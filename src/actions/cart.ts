"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { done, fail, type ActionState } from "@/lib/action";
import { rateLimit } from "@/lib/rate-limit";
import { addToCart, removeItem, setCoupon, setQuantity, updateCustomization } from "@/services/cart";

const selection = z.object({
  fieldId: z.string().min(1).max(40),
  optionId: z.string().max(40).optional(),
  value: z.string().max(600).optional(),
  fileUrl: z.string().max(500).optional(),
});

const addSchema = z.object({
  productId: z.string().min(1).max(40),
  variantId: z.string().max(40).nullish(),
  quantity: z.number().int().min(1).max(20),
  selections: z.array(selection).max(30),
  giftWrap: z.boolean().optional(),
  giftMessage: z.string().max(300).nullish(),
});

export type AddToCartPayload = z.input<typeof addSchema>;

export async function addToCartAction(payload: AddToCartPayload) {
  const parsed = addSchema.safeParse(payload);
  if (!parsed.success) return { ok: false as const, message: "That selection is not valid." };
  if (!(await rateLimit("cart", 60, 60))) return { ok: false as const, message: "Too many requests. Please wait a moment." };
  const result = await addToCart(parsed.data);
  if (result.ok) revalidatePath("/", "layout");
  return result;
}

/** Adds the item, then goes straight to checkout. */
export async function buyNowAction(payload: AddToCartPayload) {
  const result = await addToCartAction(payload);
  if (!result.ok) return result;
  redirect("/checkout");
}

export async function setQuantityAction(itemId: string, quantity: number) {
  if (typeof itemId !== "string" || !Number.isInteger(quantity)) return;
  await setQuantity(itemId, quantity);
  revalidatePath("/", "layout");
}

export async function removeItemAction(itemId: string) {
  if (typeof itemId !== "string") return;
  await removeItem(itemId);
  revalidatePath("/", "layout");
}

export async function updateCustomizationAction(itemId: string, selections: z.input<typeof selection>[]) {
  const parsed = z.array(selection).max(30).safeParse(selections);
  if (typeof itemId !== "string" || !parsed.success) return { ok: false as const, message: "That selection is not valid." };
  const result = await updateCustomization(itemId, parsed.data);
  if (result.ok) revalidatePath("/", "layout");
  return result;
}

export async function applyCouponAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await rateLimit("coupon", 10, 60))) return fail("Too many attempts. Please wait a minute.");
  const intent = formData.get("intent");
  if (intent === "remove") {
    await setCoupon(null);
    revalidatePath("/", "layout");
    return done("Code removed.");
  }
  const code = String(formData.get("code") ?? "").trim().toUpperCase().slice(0, 40);
  if (!code) return fail("Enter a discount code.");
  const result = await setCoupon(code);
  if (!result.ok) return fail(result.message);
  revalidatePath("/", "layout");
  return done(`Code ${code} applied.`);
}
