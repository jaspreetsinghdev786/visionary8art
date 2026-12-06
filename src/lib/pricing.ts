/**
 * Pure pricing rules, shared by the server (source of truth) and the product page
 * (live preview). Nothing here trusts a price sent by the browser: callers pass the
 * catalogue rows and the visitor's raw selections, and get prices back.
 */

export const OPTION_TYPES = ["SELECT", "SIZE", "COLOR", "MATERIAL", "DESIGN", "FINISH"] as const;

export type PricingOption = { id: string; label: string; swatch: string | null; priceDelta: number };

export type PricingField = {
  id: string;
  label: string;
  type: string;
  helpText: string | null;
  isRequired: boolean;
  maxLength: number | null;
  priceDelta: number;
  options: PricingOption[];
};

/** What the visitor chose for one field. */
export type Selection = { fieldId: string; optionId?: string; value?: string; fileUrl?: string };

/** A selection resolved against the catalogue: safe to display, charge and store on an order. */
export type PricedSelection = {
  fieldId: string;
  label: string;
  type: string;
  value: string;
  fileUrl?: string;
  priceDelta: number;
};

export function isOptionType(type: string) {
  return (OPTION_TYPES as readonly string[]).includes(type);
}

export function isUploadUrl(url: string) {
  return url.startsWith("/uploads/") || /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//.test(url);
}

export function priceCustomization(fields: PricingField[], selections: Selection[]) {
  const byField = new Map(selections.map((selection) => [selection.fieldId, selection]));
  const lines: PricedSelection[] = [];
  const errors: Record<string, string> = {};

  for (const field of fields) {
    const selection = byField.get(field.id);
    let line: PricedSelection | null = null;

    if (isOptionType(field.type)) {
      const option = field.options.find((candidate) => candidate.id === selection?.optionId);
      if (option) line = { fieldId: field.id, label: field.label, type: field.type, value: option.label, priceDelta: option.priceDelta };
    } else if (field.type === "FILE") {
      const url = selection?.fileUrl;
      if (url && isUploadUrl(url)) {
        line = { fieldId: field.id, label: field.label, type: field.type, value: "File attached", fileUrl: url, priceDelta: field.priceDelta };
      }
    } else if (field.type === "CHECKBOX") {
      if (selection?.value === "true") line = { fieldId: field.id, label: field.label, type: field.type, value: "Yes", priceDelta: field.priceDelta };
    } else {
      const value = selection?.value?.trim() ?? "";
      if (value) {
        if (field.maxLength && value.length > field.maxLength) {
          errors[field.id] = `Keep this to ${field.maxLength} characters or fewer.`;
          continue;
        }
        line = { fieldId: field.id, label: field.label, type: field.type, value, priceDelta: field.priceDelta };
      }
    }

    if (line) lines.push(line);
    else if (field.isRequired) errors[field.id] = isOptionType(field.type) ? "Choose an option." : "This is required.";
  }

  return { lines, total: lines.reduce((sum, line) => sum + line.priceDelta, 0), errors };
}

type PricedProduct = {
  price: number | null;
  salePrice: number | null;
  preorderEnabled: boolean;
  preorderPrice: number | null;
  preorderDepositType: string;
  preorderDepositValue: number | null;
};

/** Base unit price before customization, or null when the product has no price yet. */
export function basePrice(product: PricedProduct, variantDelta = 0, isPreorder = false) {
  const base = isPreorder && product.preorderPrice != null ? product.preorderPrice : (product.salePrice ?? product.price);
  return base == null ? null : Math.max(0, base + variantDelta);
}

/** Portion of a pre-order line charged at checkout. The rest is the balance due later. */
export function depositFor(product: PricedProduct, lineTotal: number, quantity: number) {
  if (product.preorderDepositType === "PERCENT" && product.preorderDepositValue) {
    return Math.min(lineTotal, Math.round((lineTotal * product.preorderDepositValue) / 100));
  }
  if (product.preorderDepositType === "FIXED" && product.preorderDepositValue) {
    return Math.min(lineTotal, product.preorderDepositValue * quantity);
  }
  return lineTotal;
}

export type CouponRule = { type: string; value: number; minSubtotal: number };

export function couponDiscount(coupon: CouponRule, subtotal: number) {
  if (subtotal < coupon.minSubtotal) return 0;
  if (coupon.type === "PERCENT") return Math.min(subtotal, Math.round((subtotal * coupon.value) / 100));
  if (coupon.type === "FIXED") return Math.min(subtotal, coupon.value);
  return 0;
}
