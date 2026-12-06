import "server-only";
import { randomBytes } from "node:crypto";
import { db, type Tx } from "@/lib/db";
import { getUser, newToken } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { formatDate, formatMoney, humanize, siteUrl } from "@/lib/utils";
import type { AddressInput } from "@/lib/validation";
import type { OrderStatus } from "@/generated/prisma/enums";
import { getCart, getCartRow, type CartView } from "@/services/cart";
import { sendEmail } from "@/services/email";
import { createStripeCheckout, paymentMethods, refundStripeSession, type PaymentProvider } from "@/services/payments";
import { getSettings } from "@/services/settings";

/** A problem the customer can act on. Anything else is logged and shown as a generic failure. */
export class OrderError extends Error {}

const CLOSED: OrderStatus[] = ["CANCELLED", "REFUNDED"];

function orderNumber() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(8);
  return `V8A-${Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("")}`;
}

export type PlaceOrderInput = {
  email: string;
  name: string;
  phone?: string;
  shipping: AddressInput;
  billing: AddressInput;
  shippingMethodId: string;
  provider: PaymentProvider;
  note?: string;
};

type Draft = {
  userId: string | null;
  email: string;
  customerName: string;
  phone: string | null;
  currency: string;
  shippingAddress: AddressInput;
  billingAddress: AddressInput;
  shippingMethod: string | null;
  provider: string;
  note: string | null;
  couponCode: string | null;
  customRequestId: string | null;
  totals: { subtotal: number; discount: number; shipping: number; giftWrap: number; total: number; dueNow: number };
  lines: CartView["lines"];
};

/**
 * Writes the order and reserves what it needs, all or nothing.
 * Stock, pre-order slots and coupon uses are taken with conditional updates, so two
 * shoppers racing for the last unit cannot both succeed.
 */
async function createOrder(tx: Tx, draft: Draft) {
  for (const line of draft.lines) {
    if (line.isPreorder) {
      const taken = await tx.$executeRaw`
        UPDATE "Product" SET "preorderCount" = "preorderCount" + ${line.quantity}
        WHERE "id" = ${line.productId} AND "preorderEnabled" = true
          AND ("preorderMaxQuantity" IS NULL OR "preorderCount" + ${line.quantity} <= "preorderMaxQuantity")`;
      if (taken !== 1) throw new OrderError(`Pre-orders for ${line.name} are full.`);
    }
  }

  if (draft.couponCode) {
    const used = await tx.$executeRaw`
      UPDATE "Coupon" SET "usedCount" = "usedCount" + 1
      WHERE "code" = ${draft.couponCode} AND "isActive" = true AND ("maxUses" IS NULL OR "usedCount" < "maxUses")`;
    if (used !== 1) throw new OrderError("That discount code can no longer be used.");
  }

  const isPreorder = draft.lines.some((line) => line.isPreorder);
  const order = await tx.order.create({
    data: {
      number: orderNumber(),
      accessToken: newToken(),
      userId: draft.userId,
      email: draft.email,
      phone: draft.phone,
      customerName: draft.customerName,
      currency: draft.currency,
      subtotal: draft.totals.subtotal,
      discountTotal: draft.totals.discount,
      shippingTotal: draft.totals.shipping,
      giftWrapTotal: draft.totals.giftWrap,
      total: draft.totals.total,
      dueNow: draft.totals.dueNow,
      couponCode: draft.couponCode,
      shippingAddress: draft.shippingAddress,
      billingAddress: draft.billingAddress,
      shippingMethod: draft.shippingMethod,
      paymentProvider: draft.provider,
      customerNote: draft.note,
      isPreorder,
      customRequestId: draft.customRequestId,
      events: { create: { status: "PENDING", note: "Order placed.", userId: draft.userId } },
    },
  });

  for (const line of draft.lines) {
    const item = await tx.orderItem.create({
      data: {
        orderId: order.id,
        productId: line.productId || null,
        variantId: line.variantId,
        // Snapshots: the order keeps reading correctly after the product changes or is deleted.
        productName: line.name,
        sku: line.sku,
        variantName: line.variantName,
        imageUrl: line.imageUrl,
        unitPrice: line.unitPrice,
        customizationTotal: line.customizationTotal,
        giftWrapPrice: line.giftWrapPrice,
        quantity: line.quantity,
        lineTotal: line.lineTotal,
        isPreorder: line.isPreorder,
        giftMessage: line.giftWrap ? line.giftMessage : null,
        customizations: {
          create: line.customization.map((entry) => ({
            label: entry.label,
            type: entry.type,
            value: entry.value,
            fileUrl: entry.fileUrl ?? null,
            priceDelta: entry.priceDelta,
          })),
        },
      },
    });

    if (line.isPreorder) {
      await tx.preOrder.create({
        data: {
          orderItemId: item.id,
          productId: line.productId,
          userId: draft.userId,
          quantity: line.quantity,
          expectedAt: line.expectedAt,
          depositAmount: line.deposit,
          balanceAmount: line.lineTotal - line.deposit,
        },
      });
      continue;
    }

    if (!line.productId) continue;
    const stock = await tx.inventory.findFirst({ where: { productId: line.productId, variantId: line.variantId ?? null } });
    if (!stock?.isTracked) continue;
    const reserved = await tx.inventory.updateMany({
      where: { id: stock.id, quantity: { gte: line.quantity } },
      data: { quantity: { decrement: line.quantity } },
    });
    if (reserved.count !== 1) throw new OrderError(`${line.name} just sold out. Please update your cart.`);
    const after = await tx.inventory.findUniqueOrThrow({ where: { id: stock.id } });
    await tx.inventoryTransaction.create({
      data: { inventoryId: stock.id, delta: -line.quantity, balance: after.quantity, reason: "SALE", orderId: order.id, userId: draft.userId, note: `Order ${order.number}` },
    });
  }

  return order;
}

/** Turns the visitor's cart into an order and starts payment. Returns where to send them next. */
export async function placeOrder(input: PlaceOrderInput) {
  const [user, settings, cartRow] = await Promise.all([getUser(), getSettings(), getCartRow()]);
  if (!cartRow?.items.length) throw new OrderError("Your cart is empty.");

  if (!paymentMethods(settings).some((method) => method.id === input.provider)) {
    throw new OrderError("That payment method is not available.");
  }
  const method = await db.shippingMethod.findFirst({ where: { id: input.shippingMethodId, isActive: true } });
  if (!method) throw new OrderError("Choose a delivery method.");

  // Every price is rebuilt from the catalogue here; nothing from the browser is trusted.
  const cart = await getCart({ id: method.id, name: method.name, price: method.price, freeOver: method.freeOver });
  if (cart.hasIssues) throw new OrderError("Some items in your cart need attention before you can check out.");
  if (cart.couponError) throw new OrderError(cart.couponError);

  const order = await db.$transaction(async (tx) => {
    const created = await createOrder(tx, {
      userId: user?.id ?? null,
      email: input.email,
      customerName: input.name,
      phone: input.phone ?? null,
      currency: cart.currency,
      shippingAddress: input.shipping,
      billingAddress: input.billing,
      shippingMethod: method.name,
      provider: input.provider,
      note: input.note ?? null,
      couponCode: cart.coupon?.code ?? null,
      customRequestId: null,
      totals: { subtotal: cart.subtotal, discount: cart.discount, shipping: cart.shipping, giftWrap: cart.giftWrapTotal, total: cart.total, dueNow: cart.dueNow },
      lines: cart.lines,
    });
    await tx.cartItem.deleteMany({ where: { cartId: cartRow.id } });
    await tx.cart.update({ where: { id: cartRow.id }, data: { couponCode: null } });
    return created;
  });

  return startPayment(order.id);
}

/** Creates an order for an approved custom-order quote. Called when the customer accepts it. */
export async function placeQuoteOrder(requestId: string, input: Omit<PlaceOrderInput, "shippingMethodId">) {
  const [user, settings] = await Promise.all([getUser(), getSettings()]);
  if (!paymentMethods(settings).some((method) => method.id === input.provider)) {
    throw new OrderError("That payment method is not available.");
  }

  const order = await db.$transaction(async (tx) => {
    const request = await tx.customOrderRequest.findUnique({ where: { id: requestId }, include: { order: true, attachments: true } });
    if (!request || request.status !== "QUOTED" || request.quoteAmount == null) throw new OrderError("This quote is not open for payment.");
    if (request.order) throw new OrderError("This quote already has an order.");
    if (request.quoteValidUntil && request.quoteValidUntil < new Date()) throw new OrderError("This quote has expired. Reply to ask for a new one.");

    const amount = request.quoteAmount;
    const created = await createOrder(tx, {
      userId: request.userId ?? user?.id ?? null,
      email: input.email,
      customerName: input.name,
      phone: input.phone ?? null,
      currency: settings.currency,
      shippingAddress: input.shipping,
      billingAddress: input.billing,
      shippingMethod: "Included in quote",
      provider: input.provider,
      note: input.note ?? null,
      couponCode: null,
      customRequestId: request.id,
      totals: { subtotal: amount, discount: 0, shipping: 0, giftWrap: 0, total: amount, dueNow: amount },
      lines: [
        {
          id: request.id,
          productId: request.productId ?? "",
          variantId: null,
          slug: "",
          name: `Custom order ${request.reference}`,
          sku: request.reference,
          variantName: null,
          imageUrl: request.attachments.find((file) => file.kind === "DESIGN_PREVIEW")?.url ?? null,
          imageAlt: "",
          quantity: 1,
          isPreorder: false,
          expectedAt: null,
          unitPrice: amount,
          customization: [
            { fieldId: "brief", label: "Brief", type: "TEXTAREA", value: request.description.slice(0, 2000), priceDelta: 0 },
            ...(request.size ? [{ fieldId: "size", label: "Size", type: "TEXT", value: request.size, priceDelta: 0 }] : []),
            ...(request.colour ? [{ fieldId: "colour", label: "Colour", type: "TEXT", value: request.colour, priceDelta: 0 }] : []),
            ...(request.design ? [{ fieldId: "design", label: "Design", type: "TEXT", value: request.design, priceDelta: 0 }] : []),
          ],
          customizationTotal: 0,
          giftWrap: false,
          giftWrapPrice: 0,
          giftMessage: null,
          lineTotal: amount,
          deposit: amount,
          issue: null,
          fields: [],
          selections: [],
        },
      ],
    });
    await tx.customOrderRequest.update({ where: { id: request.id }, data: { status: "APPROVED" } });
    return created;
  });

  return startPayment(order.id);
}

function orderUrl(token: string) {
  return siteUrl(`/orders/${token}`);
}

/**
 * Starts (or restarts) payment for whatever the order currently owes.
 * First payment: the amount due at checkout. Later: the outstanding pre-order balance.
 */
export async function startPayment(orderId: string): Promise<{ redirect: string }> {
  const order = await db.order.findUniqueOrThrow({ where: { id: orderId } });
  const settings = await getSettings();
  const page = `/orders/${order.accessToken}`;
  if (CLOSED.includes(order.status)) throw new OrderError("This order is closed.");

  const first = order.amountPaid === 0;
  const amount = first ? order.dueNow : order.total - order.amountPaid;
  const kind = first ? (order.dueNow < order.total ? "DEPOSIT" : "FULL") : "BALANCE";
  const money = (value: number) => formatMoney(value, order.currency, settings.locale);

  if (amount <= 0) {
    if (first) {
      // Fully discounted order: nothing to charge, so it is settled here on the server.
      const payment = await db.payment.create({ data: { orderId, provider: "none", kind: "FULL", amount: 0, currency: order.currency, note: "Nothing to pay." } });
      await settlePayment({ paymentId: payment.id, amount: 0, eventId: null });
    }
    return { redirect: page };
  }

  // Any earlier unfinished attempt is superseded by this one.
  await db.payment.updateMany({ where: { orderId, state: "PENDING" }, data: { state: "CANCELLED", note: "Superseded by a new payment attempt." } });

  if (order.paymentProvider === "stripe") {
    const session = await createStripeCheckout({ orderId, orderNumber: order.number, accessToken: order.accessToken, email: order.email, currency: order.currency, amount, kind });
    await db.payment.create({ data: { orderId, provider: "stripe", providerRef: session.id, kind, amount, currency: order.currency } });
    await db.order.update({ where: { id: orderId }, data: { paymentStatus: first ? "PENDING" : order.paymentStatus } });
    return { redirect: session.url };
  }

  // Bank transfer: the order waits until staff confirm the funds arrived.
  await db.payment.create({ data: { orderId, provider: "bank_transfer", kind, amount, currency: order.currency, note: "Awaiting transfer." } });
  if (first) {
    await db.order.update({ where: { id: orderId }, data: { paymentStatus: "PENDING" } });
    await sendEmail({
      to: order.email,
      template: "order_confirmation",
      userId: order.userId,
      orderId,
      vars: { name: order.customerName, orderNumber: order.number, total: money(order.total), paymentStatus: `Awaiting bank transfer of ${money(amount)}`, orderUrl: orderUrl(order.accessToken) },
    });
  }
  return { redirect: page };
}

type Settlement = { paymentId: string; amount: number; eventId: string | null; adminId?: string };

/**
 * Marks one payment as received and moves the order forward.
 * Only trusted callers reach this: the signed Stripe webhook, or staff confirming a bank transfer.
 * Safe to call twice for the same payment: the second call does nothing.
 */
export async function settlePayment({ paymentId, amount, eventId, adminId }: Settlement) {
  const result = await db.$transaction(async (tx) => {
    // Claim the payment first, so a duplicate webhook delivery cannot settle it twice.
    const claimed = await tx.payment.updateMany({ where: { id: paymentId, state: { in: ["PENDING", "FAILED", "CANCELLED"] }, amount }, data: { state: "SUCCEEDED", eventId } });
    if (claimed.count !== 1) return null;

    const payment = await tx.payment.findUniqueOrThrow({ where: { id: paymentId } });
    const order = await tx.order.findUniqueOrThrow({ where: { id: payment.orderId }, include: { items: { include: { preOrder: true } } } });
    const amountPaid = order.amountPaid + payment.amount;
    const firstPayment = order.status === "PENDING";

    await tx.order.update({
      where: { id: order.id },
      data: {
        amountPaid,
        paymentStatus: amountPaid >= order.total ? "PAID" : "PARTIALLY_PAID",
        ...(firstPayment ? { status: "CONFIRMED" } : {}),
      },
    });
    await tx.orderStatusEvent.create({
      data: {
        orderId: order.id,
        status: firstPayment ? "CONFIRMED" : order.status,
        note: `${humanize(payment.kind)} payment of ${formatMoney(payment.amount, payment.currency)} received.`,
        userId: adminId ?? null,
      },
    });

    for (const item of order.items) {
      if (firstPayment && item.productId) {
        await tx.product.update({ where: { id: item.productId }, data: { soldCount: { increment: item.quantity } } });
      }
      if (!item.preOrder) continue;
      if (payment.kind === "BALANCE" || amountPaid >= order.total) {
        await tx.preOrder.update({
          where: { id: item.preOrder.id },
          data: { balancePaidAt: item.preOrder.balanceAmount > 0 ? new Date() : null, status: item.preOrder.status === "BALANCE_DUE" ? "CONVERTED" : item.preOrder.status === "AWAITING_PAYMENT" ? "CONFIRMED" : item.preOrder.status },
        });
      } else if (item.preOrder.status === "AWAITING_PAYMENT") {
        await tx.preOrder.update({ where: { id: item.preOrder.id }, data: { status: "CONFIRMED" } });
      }
    }

    if (firstPayment && order.customRequestId) {
      await tx.customOrderRequest.update({ where: { id: order.customRequestId }, data: { status: "PAID" } });
    }
    return { order, payment, amountPaid, firstPayment };
  });

  if (!result) return false;
  const { order, payment, amountPaid, firstPayment } = result;
  const settings = await getSettings();
  const money = (value: number) => formatMoney(value, order.currency, settings.locale);
  const base = { name: order.customerName, orderNumber: order.number, orderUrl: orderUrl(order.accessToken) };

  if (firstPayment && order.paymentProvider !== "bank_transfer") {
    await sendEmail({ to: order.email, template: "order_confirmation", userId: order.userId, orderId: order.id, vars: { ...base, total: money(order.total), paymentStatus: amountPaid >= order.total ? "Paid" : `Deposit of ${money(payment.amount)} paid` } });
  }
  if (payment.amount > 0) {
    await sendEmail({ to: order.email, template: "payment_received", userId: order.userId, orderId: order.id, vars: { ...base, amount: money(payment.amount) } });
  }
  const preorder = order.items.find((item) => item.preOrder)?.preOrder;
  if (firstPayment && preorder) {
    await sendEmail({
      to: order.email,
      template: "preorder_confirmation",
      userId: order.userId,
      orderId: order.id,
      vars: { ...base, expectedDate: preorder.expectedAt ? formatDate(preorder.expectedAt, settings.locale) : "To be confirmed", amount: money(payment.amount), balance: money(order.total - amountPaid) },
    });
  }
  if (adminId) await audit({ userId: adminId, action: "payment.confirm", entity: "Order", entityId: order.id, summary: `Confirmed ${money(payment.amount)} for ${order.number}` });
  return true;
}

/** A gateway reported that a payment attempt failed or was abandoned. Stock stays reserved so the customer can retry. */
export async function failPayment(paymentId: string, state: "FAILED" | "CANCELLED", eventId: string | null) {
  await db.$transaction(async (tx) => {
    const changed = await tx.payment.updateMany({ where: { id: paymentId, state: "PENDING" }, data: { state, eventId } });
    if (changed.count !== 1) return;
    const payment = await tx.payment.findUniqueOrThrow({ where: { id: paymentId }, include: { order: true } });
    if (payment.order.amountPaid === 0 && !CLOSED.includes(payment.order.status)) {
      await tx.order.update({ where: { id: payment.orderId }, data: { paymentStatus: state } });
    }
  });
}

/** Cancels an order and returns everything it reserved. Does not move money: refund separately. */
export async function cancelOrder(orderId: string, actor: { userId: string | null; note?: string }) {
  const order = await db.$transaction(async (tx) => {
    const claimed = await tx.order.updateMany({
      where: { id: orderId, status: { in: ["PENDING", "CONFIRMED", "PROCESSING", "CUSTOMIZATION_IN_PROGRESS", "READY_TO_SHIP"] } },
      data: { status: "CANCELLED", cancelledAt: new Date() },
    });
    if (claimed.count !== 1) throw new OrderError("This order can no longer be cancelled.");
    const current = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: { include: { preOrder: true } } } });

    for (const item of current.items) {
      if (item.preOrder) {
        await tx.preOrder.update({ where: { id: item.preOrder.id }, data: { status: "CANCELLED" } });
        if (item.productId) {
          await tx.$executeRaw`UPDATE "Product" SET "preorderCount" = GREATEST(0, "preorderCount" - ${item.quantity}) WHERE "id" = ${item.productId}`;
        }
        continue;
      }
      if (!item.productId) continue;
      const stock = await tx.inventory.findFirst({ where: { productId: item.productId, variantId: item.variantId ?? null } });
      if (!stock?.isTracked) continue;
      const after = await tx.inventory.update({ where: { id: stock.id }, data: { quantity: { increment: item.quantity } } });
      await tx.inventoryTransaction.create({
        data: { inventoryId: stock.id, delta: item.quantity, balance: after.quantity, reason: "CANCELLATION", orderId, userId: actor.userId, note: `Order ${current.number} cancelled` },
      });
    }

    if (current.couponCode) {
      await tx.$executeRaw`UPDATE "Coupon" SET "usedCount" = GREATEST(0, "usedCount" - 1) WHERE "code" = ${current.couponCode}`;
    }
    await tx.payment.updateMany({ where: { orderId, state: "PENDING" }, data: { state: "CANCELLED", note: "Order cancelled." } });
    if (current.amountPaid === 0) await tx.order.update({ where: { id: orderId }, data: { paymentStatus: "CANCELLED" } });
    if (current.customRequestId) await tx.customOrderRequest.update({ where: { id: current.customRequestId }, data: { status: "CANCELLED" } });
    await tx.orderStatusEvent.create({ data: { orderId, status: "CANCELLED", note: actor.note ?? "Order cancelled.", userId: actor.userId } });
    return current;
  });

  await sendEmail({
    to: order.email,
    template: "order_status",
    userId: order.userId,
    orderId,
    vars: { name: order.customerName, orderNumber: order.number, status: "Cancelled", note: actor.note ?? "", orderUrl: orderUrl(order.accessToken) },
  });
  return order;
}

/**
 * Refunds money that was actually received. Card payments go back through Stripe's API;
 * bank transfers are recorded once staff have sent the money back themselves.
 */
export async function refundOrder(orderId: string, amount: number, adminId: string, note?: string) {
  const order = await db.order.findUniqueOrThrow({ where: { id: orderId }, include: { payments: true } });
  const refundable = order.amountPaid - order.amountRefunded;
  if (!Number.isInteger(amount) || amount <= 0) throw new OrderError("Enter a refund amount.");
  if (amount > refundable) throw new OrderError("That is more than this order has been paid.");

  let reference: string | null = null;
  if (order.paymentProvider === "stripe") {
    // Spread the refund over the settled card payments, newest first.
    let left = amount;
    const settled = order.payments.filter((payment) => payment.provider === "stripe" && payment.state === "SUCCEEDED" && payment.kind !== "REFUND" && payment.providerRef).reverse();
    const refunds: string[] = [];
    for (const payment of settled) {
      if (left <= 0) break;
      const part = Math.min(left, payment.amount);
      refunds.push(await refundStripeSession(payment.providerRef!, part));
      left -= part;
    }
    if (left > 0) throw new OrderError("Stripe could not refund the full amount. Check the Stripe dashboard.");
    reference = refunds.join(",");
  }

  const full = order.amountRefunded + amount >= order.amountPaid;
  await db.$transaction(async (tx) => {
    await tx.payment.create({
      data: { orderId, provider: order.paymentProvider, providerRef: reference, kind: "REFUND", state: "SUCCEEDED", amount, currency: order.currency, note: note ?? null },
    });
    await tx.order.update({
      where: { id: orderId },
      data: { amountRefunded: { increment: amount }, ...(full ? { paymentStatus: "REFUNDED", status: "REFUNDED" } : {}) },
    });
    await tx.orderStatusEvent.create({
      data: { orderId, status: full ? "REFUNDED" : order.status, note: `Refund of ${formatMoney(amount, order.currency)}${note ? `: ${note}` : ""}`, userId: adminId },
    });
  });

  const settings = await getSettings();
  await audit({ userId: adminId, action: "order.refund", entity: "Order", entityId: orderId, summary: `Refunded ${formatMoney(amount, order.currency, settings.locale)} on ${order.number}` });
  await sendEmail({
    to: order.email,
    template: "order_status",
    userId: order.userId,
    orderId,
    vars: { name: order.customerName, orderNumber: order.number, status: full ? "Refunded" : "Partially refunded", note: `Refund amount: ${formatMoney(amount, order.currency, settings.locale)}`, orderUrl: orderUrl(order.accessToken) },
  });
}

/** Admin status change, with optional tracking details. Cancel and refund have their own functions. */
export async function updateOrderStatus(orderId: string, status: OrderStatus, adminId: string, options: { note?: string; carrier?: string; trackingNumber?: string; trackingUrl?: string } = {}) {
  if (status === "CANCELLED") return cancelOrder(orderId, { userId: adminId, note: options.note });
  if (status === "REFUNDED") throw new OrderError("Use the refund form to refund an order.");

  const order = await db.$transaction(async (tx) => {
    const current = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { shipments: true, items: { include: { preOrder: true } } } });
    if (CLOSED.includes(current.status)) throw new OrderError("This order is closed.");
    await tx.order.update({ where: { id: orderId }, data: { status } });
    await tx.orderStatusEvent.create({ data: { orderId, status, note: options.note ?? null, userId: adminId } });

    const hasTracking = options.carrier || options.trackingNumber || options.trackingUrl;
    if (status === "SHIPPED" || status === "DELIVERED" || hasTracking) {
      const shipment = current.shipments[0];
      const data = {
        ...(options.carrier ? { carrier: options.carrier } : {}),
        ...(options.trackingNumber ? { trackingNumber: options.trackingNumber } : {}),
        ...(options.trackingUrl ? { trackingUrl: options.trackingUrl } : {}),
        ...(status === "SHIPPED" && !shipment?.shippedAt ? { shippedAt: new Date() } : {}),
        ...(status === "DELIVERED" ? { deliveredAt: new Date(), ...(shipment?.shippedAt ? {} : { shippedAt: new Date() }) } : {}),
      };
      if (shipment) await tx.shipment.update({ where: { id: shipment.id }, data });
      else await tx.shipment.create({ data: { orderId, ...data } });
    }
    if (status === "DELIVERED" && current.customRequestId) {
      await tx.customOrderRequest.update({ where: { id: current.customRequestId }, data: { status: "COMPLETED" } });
    }
    return current;
  });

  const tracking = [options.carrier, options.trackingNumber].filter(Boolean).join(" ");
  await audit({ userId: adminId, action: "order.status", entity: "Order", entityId: orderId, summary: `${order.number}: ${order.status} to ${status}` });
  await sendEmail({
    to: order.email,
    template: "order_status",
    userId: order.userId,
    orderId,
    vars: { name: order.customerName, orderNumber: order.number, status: humanize(status), note: [options.note, tracking ? `Tracking: ${tracking}` : ""].filter(Boolean).join("\n"), orderUrl: orderUrl(order.accessToken) },
  });
  return order;
}

const orderInclude = {
  items: { include: { customizations: true, preOrder: true }, orderBy: { createdAt: "asc" as const } },
  payments: { orderBy: { createdAt: "asc" as const } },
  shipments: true,
  events: { orderBy: { createdAt: "asc" as const } },
};

/** Guest-safe lookup: the token in the URL is the credential. */
export function getOrderByToken(token: string) {
  return db.order.findUnique({ where: { accessToken: token }, include: orderInclude });
}

export function getOrderForUser(orderId: string, userId: string) {
  return db.order.findFirst({ where: { id: orderId, userId }, include: orderInclude });
}

export type OrderDetail = NonNullable<Awaited<ReturnType<typeof getOrderByToken>>>;

/** What the customer may still pay online, or null. A balance is payable only once staff ask for it. */
export function payableNow(order: OrderDetail) {
  if (CLOSED.includes(order.status)) return null;
  if (order.amountPaid === 0) return order.dueNow > 0 ? { amount: order.dueNow, kind: order.dueNow < order.total ? ("DEPOSIT" as const) : ("FULL" as const) } : null;
  const outstanding = order.total - order.amountPaid;
  const requested = order.items.some((item) => item.preOrder?.status === "BALANCE_DUE");
  return outstanding > 0 && requested ? { amount: outstanding, kind: "BALANCE" as const } : null;
}
