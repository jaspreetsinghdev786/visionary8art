import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { db } from "@/lib/db";
import { getUser, newToken } from "@/lib/auth";
import { basePrice, couponDiscount, depositFor, priceCustomization, type PricedSelection, type PricingField, type Selection } from "@/lib/pricing";
import { getSettings } from "@/services/settings";

const CART_COOKIE = "v8a_cart";
const MAX_QUANTITY = 20;

const itemInclude = {
  product: {
    include: {
      images: { orderBy: [{ isPrimary: "desc" as const }, { sortOrder: "asc" as const }], take: 1 },
      inventory: true,
      customizationFields: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" as const },
        include: { options: { where: { isActive: true }, orderBy: { sortOrder: "asc" as const } } },
      },
    },
  },
  variant: { include: { inventory: true } },
};

async function findCart() {
  const user = await getUser();
  const token = (await cookies()).get(CART_COOKIE)?.value;
  if (user) {
    const mine = await db.cart.findUnique({ where: { userId: user.id }, include: { items: { include: itemInclude, orderBy: { createdAt: "asc" } } } });
    if (mine) return mine;
  }
  if (!token) return null;
  const cart = await db.cart.findUnique({ where: { token }, include: { items: { include: itemInclude, orderBy: { createdAt: "asc" } } } });
  // A guest cookie must never open another account's cart.
  if (cart?.userId && cart.userId !== user?.id) return null;
  return cart;
}

type CartRow = NonNullable<Awaited<ReturnType<typeof findCart>>>;
type ItemRow = CartRow["items"][number];

export type CartLine = {
  id: string;
  productId: string;
  variantId: string | null;
  slug: string;
  name: string;
  sku: string;
  variantName: string | null;
  imageUrl: string | null;
  imageAlt: string;
  quantity: number;
  isPreorder: boolean;
  expectedAt: Date | null;
  unitPrice: number;
  customization: PricedSelection[];
  customizationTotal: number;
  giftWrap: boolean;
  giftWrapPrice: number;
  giftMessage: string | null;
  lineTotal: number;
  deposit: number;
  /** Set when the line can no longer be bought as it stands. Checkout is blocked until resolved. */
  issue: string | null;
  /** For the "edit personalisation" form on the cart page. */
  fields: PricingField[];
  selections: Selection[];
};

function priceLine(item: ItemRow, giftWrapPrice: number): CartLine {
  const { product, variant } = item;
  const base = basePrice(product, variant?.priceDelta ?? 0, item.isPreorder);
  const priced = priceCustomization(product.customizationFields, (item.customization ?? []) as unknown as Selection[]);
  const unitPrice = (base ?? 0) + priced.total;
  const wrap = item.giftWrap && product.giftWrapAvailable ? giftWrapPrice : 0;
  const lineTotal = unitPrice * item.quantity;

  let issue: string | null = null;
  if (product.status !== "PUBLISHED") issue = "This item is no longer available.";
  else if (base == null) issue = "This item does not have a price yet.";
  else if (item.isPreorder !== product.preorderEnabled) {
    issue = product.preorderEnabled ? "This item is now pre-order only." : "Pre-orders for this item have closed.";
  } else if (Object.keys(priced.errors).length) issue = "Personalisation details are missing.";
  else if (item.isPreorder) {
    const left = product.preorderMaxQuantity == null ? Infinity : product.preorderMaxQuantity - product.preorderCount;
    if (item.quantity > left) issue = left > 0 ? `Only ${left} left to pre-order.` : "Pre-orders are full.";
  } else {
    const stock = variant ? variant.inventory : product.inventory.find((row) => row.variantId == null);
    if (stock?.isTracked && stock.quantity < item.quantity) {
      issue = stock.quantity > 0 ? `Only ${stock.quantity} in stock.` : "This item is sold out.";
    }
  }

  return {
    id: item.id,
    productId: product.id,
    variantId: item.variantId,
    slug: product.slug,
    name: product.name,
    sku: variant?.sku ?? product.sku,
    variantName: variant?.name ?? null,
    imageUrl: product.images[0]?.thumbUrl ?? product.images[0]?.url ?? null,
    imageAlt: product.images[0]?.alt ?? product.name,
    quantity: item.quantity,
    isPreorder: item.isPreorder,
    expectedAt: item.isPreorder ? product.preorderAvailableAt : null,
    unitPrice,
    customization: priced.lines,
    customizationTotal: priced.total,
    giftWrap: wrap > 0 || (item.giftWrap && product.giftWrapAvailable),
    giftWrapPrice: wrap,
    giftMessage: item.giftMessage,
    lineTotal,
    deposit: item.isPreorder ? depositFor(product, lineTotal, item.quantity) : lineTotal,
    issue,
    fields: product.customizationFields.map((field) => ({
      id: field.id,
      label: field.label,
      type: field.type,
      helpText: field.helpText,
      isRequired: field.isRequired,
      maxLength: field.maxLength,
      priceDelta: field.priceDelta,
      options: field.options.map((option) => ({ id: option.id, label: option.label, swatch: option.swatch, priceDelta: option.priceDelta })),
    })),
    selections: (item.customization ?? []) as unknown as Selection[],
  };
}

export type CouponResult = { code: string; discount: number; freeShipping: boolean } | null;

/** Validates a coupon against the cart subtotal. Returns an error message when it cannot be used. */
export async function evaluateCoupon(code: string | null | undefined, subtotal: number) {
  if (!code) return { coupon: null as CouponResult, error: null as string | null };
  const coupon = await db.coupon.findUnique({ where: { code: code.toUpperCase() } });
  const now = new Date();
  if (!coupon || !coupon.isActive) return { coupon: null, error: "That code is not valid." };
  if (coupon.startsAt && coupon.startsAt > now) return { coupon: null, error: "That code is not active yet." };
  if (coupon.endsAt && coupon.endsAt < now) return { coupon: null, error: "That code has expired." };
  if (coupon.maxUses != null && coupon.usedCount >= coupon.maxUses) return { coupon: null, error: "That code has been fully used." };
  if (subtotal < coupon.minSubtotal) return { coupon: null, error: "Your order does not meet this code's minimum." };
  return {
    coupon: { code: coupon.code, discount: couponDiscount(coupon, subtotal), freeShipping: coupon.type === "FREE_SHIPPING" },
    error: null,
  };
}

export type ShippingChoice = { id: string; name: string; price: number; freeOver: number | null };

export function shippingCost(method: ShippingChoice | null, subtotalAfterDiscount: number, freeShipping: boolean) {
  if (!method || freeShipping) return 0;
  if (method.freeOver != null && subtotalAfterDiscount >= method.freeOver) return 0;
  return method.price;
}

export type CartView = {
  id: string | null;
  lines: CartLine[];
  count: number;
  currency: string;
  locale: string;
  subtotal: number;
  giftWrapTotal: number;
  coupon: CouponResult;
  couponError: string | null;
  discount: number;
  shipping: number;
  total: number;
  /** Charged at checkout. Lower than `total` when a pre-order takes a deposit. */
  dueNow: number;
  balanceLater: number;
  hasPreorder: boolean;
  hasIssues: boolean;
};

/** The priced cart. Every figure is recomputed from the catalogue on each call. */
export async function getCart(shipping: ShippingChoice | null = null): Promise<CartView> {
  const [cart, settings] = await Promise.all([findCart(), getSettings()]);
  const giftWrapPrice = settings.giftWrapEnabled ? settings.giftWrapPrice : 0;
  const lines = (cart?.items ?? []).map((item) => priceLine(item, giftWrapPrice));

  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  const giftWrapTotal = lines.reduce((sum, line) => sum + line.giftWrapPrice, 0);
  const { coupon, error: couponError } = await evaluateCoupon(cart?.couponCode, subtotal);
  const discount = coupon?.discount ?? 0;
  const shippingTotal = lines.length ? shippingCost(shipping, subtotal - discount, coupon?.freeShipping ?? false) : 0;
  const total = subtotal - discount + giftWrapTotal + shippingTotal;
  const balanceLater = Math.min(
    total,
    lines.reduce((sum, line) => sum + (line.lineTotal - line.deposit), 0),
  );

  return {
    id: cart?.id ?? null,
    lines,
    count: lines.reduce((sum, line) => sum + line.quantity, 0),
    currency: settings.currency,
    locale: settings.locale,
    subtotal,
    giftWrapTotal,
    coupon,
    couponError,
    discount,
    shipping: shippingTotal,
    total,
    dueNow: total - balanceLater,
    balanceLater,
    hasPreorder: lines.some((line) => line.isPreorder),
    hasIssues: lines.some((line) => line.issue),
  };
}

/** Header badge. Deduplicated per request. */
export const getCartCount = cache(async () => {
  const cart = await findCart();
  return cart?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0;
});

// ───────────── Mutations (call only from server actions / route handlers) ─────────────

async function ensureCart() {
  const existing = await findCart();
  if (existing) return existing.id;
  const user = await getUser();
  const token = newToken();
  const cart = await db.cart.create({ data: { token, userId: user?.id ?? null } });
  (await cookies()).set(CART_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 60,
  });
  return cart.id;
}

export type AddToCartInput = {
  productId: string;
  variantId?: string | null;
  quantity: number;
  selections: Selection[];
  giftWrap?: boolean;
  giftMessage?: string | null;
};

export async function addToCart(input: AddToCartInput) {
  const product = await db.product.findFirst({
    where: { id: input.productId, status: "PUBLISHED" },
    include: {
      variants: { where: { isActive: true } },
      customizationFields: { where: { isActive: true }, include: { options: { where: { isActive: true } } } },
    },
  });
  if (!product) return { ok: false as const, message: "This product is not available." };

  const variant = input.variantId ? product.variants.find((candidate) => candidate.id === input.variantId) : null;
  if (product.variants.length > 0 && !variant) return { ok: false as const, message: "Choose an option first." };

  const isPreorder = product.preorderEnabled;
  if (basePrice(product, variant?.priceDelta ?? 0, isPreorder) == null) {
    return { ok: false as const, message: "This product does not have a price yet. Request a quote instead." };
  }

  const priced = priceCustomization(product.customizationFields, input.selections);
  if (Object.keys(priced.errors).length) {
    return { ok: false as const, message: "Please complete the personalisation details.", fieldErrors: priced.errors };
  }

  const quantity = Math.min(MAX_QUANTITY, Math.max(1, Math.floor(input.quantity) || 1));
  // Store only what was accepted, so unknown field ids from the browser are dropped.
  const customization: Selection[] = priced.lines.map((line) => {
    const original = input.selections.find((selection) => selection.fieldId === line.fieldId)!;
    return { fieldId: line.fieldId, optionId: original.optionId, value: original.value?.trim(), fileUrl: line.fileUrl };
  });

  const cartId = await ensureCart();
  const giftWrap = Boolean(input.giftWrap) && product.giftWrapAvailable;
  const giftMessage = giftWrap ? (input.giftMessage?.trim().slice(0, 300) ?? null) : null;

  // Identical plain items stack; personalised ones stay separate lines.
  if (customization.length === 0 && !giftWrap) {
    const same = await db.cartItem.findFirst({
      where: { cartId, productId: product.id, variantId: variant?.id ?? null, isPreorder, giftWrap: false, customization: { equals: [] } },
    });
    if (same) {
      await db.cartItem.update({ where: { id: same.id }, data: { quantity: Math.min(MAX_QUANTITY, same.quantity + quantity) } });
      return { ok: true as const };
    }
  }

  await db.cartItem.create({
    data: { cartId, productId: product.id, variantId: variant?.id ?? null, quantity, isPreorder, customization, giftWrap, giftMessage },
  });
  return { ok: true as const };
}

async function ownItem(itemId: string) {
  const cart = await findCart();
  return cart?.items.find((item) => item.id === itemId) ?? null;
}

export async function setQuantity(itemId: string, quantity: number) {
  const item = await ownItem(itemId);
  if (!item) return;
  if (quantity <= 0) await db.cartItem.delete({ where: { id: item.id } });
  else await db.cartItem.update({ where: { id: item.id }, data: { quantity: Math.min(MAX_QUANTITY, Math.floor(quantity)) } });
}

export async function removeItem(itemId: string) {
  const item = await ownItem(itemId);
  if (item) await db.cartItem.delete({ where: { id: item.id } });
}

export async function updateCustomization(itemId: string, selections: Selection[]) {
  const item = await ownItem(itemId);
  if (!item) return { ok: false as const, message: "That item is no longer in your cart." };
  const priced = priceCustomization(item.product.customizationFields, selections);
  if (Object.keys(priced.errors).length) {
    return { ok: false as const, message: "Please complete the personalisation details.", fieldErrors: priced.errors };
  }
  const customization: Selection[] = priced.lines.map((line) => {
    const original = selections.find((selection) => selection.fieldId === line.fieldId)!;
    return { fieldId: line.fieldId, optionId: original.optionId, value: original.value?.trim(), fileUrl: line.fileUrl };
  });
  await db.cartItem.update({ where: { id: item.id }, data: { customization } });
  return { ok: true as const };
}

export async function setCoupon(code: string | null) {
  const cart = await findCart();
  if (!cart) return { ok: false as const, message: "Your cart is empty." };
  if (!code) {
    await db.cart.update({ where: { id: cart.id }, data: { couponCode: null } });
    return { ok: true as const };
  }
  const view = await getCart();
  const { coupon, error } = await evaluateCoupon(code, view.subtotal);
  if (!coupon) return { ok: false as const, message: error ?? "That code is not valid." };
  await db.cart.update({ where: { id: cart.id }, data: { couponCode: coupon.code } });
  return { ok: true as const };
}

/** After sign-in: the guest cart becomes the account's cart, or its lines move into the existing one. */
export async function attachCartToUser(userId: string) {
  const store = await cookies();
  const token = store.get(CART_COOKIE)?.value;
  if (!token) return;
  const guest = await db.cart.findUnique({ where: { token }, include: { items: true } });
  if (!guest || guest.userId === userId) return;
  if (guest.userId) {
    store.delete(CART_COOKIE);
    return;
  }
  const mine = await db.cart.findUnique({ where: { userId } });
  if (!mine) {
    await db.cart.update({ where: { id: guest.id }, data: { userId } });
    return;
  }
  await db.$transaction([
    db.cartItem.updateMany({ where: { cartId: guest.id }, data: { cartId: mine.id } }),
    db.cart.delete({ where: { id: guest.id } }),
  ]);
  store.delete(CART_COOKIE);
}

export async function clearCart(cartId: string) {
  await db.cartItem.deleteMany({ where: { cartId } });
  await db.cart.update({ where: { id: cartId }, data: { couponCode: null } });
}

/** Raw cart rows for the order service, which re-validates everything inside a transaction. */
export async function getCartRow() {
  return findCart();
}
