"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { fail, type ActionState } from "@/lib/action";
import { rateLimit } from "@/lib/rate-limit";
import { addressSchema, emailSchema, nameSchema, phoneSchema, readAddress } from "@/lib/validation";
import { cancelOrder, getOrderByToken, OrderError, payableNow, placeOrder, placeQuoteOrder, startPayment } from "@/services/orders";

const contactSchema = z.object({
  email: emailSchema,
  name: nameSchema,
  phone: phoneSchema.optional(),
  provider: z.enum(["stripe", "bank_transfer"], "Choose a payment method."),
  note: z.string().max(1000).optional(),
});

function value(formData: FormData, key: string) {
  const raw = formData.get(key);
  return typeof raw === "string" && raw.trim() ? raw.trim() : undefined;
}

function collect(errors: Record<string, string[]>, prefix: string, error: z.ZodError) {
  for (const issue of error.issues) (errors[`${prefix}${String(issue.path[0] ?? "form")}`] ??= []).push(issue.message);
}

function readCheckout(formData: FormData) {
  const errors: Record<string, string[]> = {};
  const contact = contactSchema.safeParse({
    email: value(formData, "email"),
    name: value(formData, "shipping.fullName"),
    phone: value(formData, "shipping.phone"),
    provider: value(formData, "provider"),
    note: value(formData, "note"),
  });
  if (!contact.success) collect(errors, "", contact.error);

  const shipping = addressSchema.safeParse(readAddress(formData, "shipping"));
  if (!shipping.success) collect(errors, "shipping.", shipping.error);

  const sameBilling = formData.get("billingSame") === "on";
  const billing = sameBilling ? shipping : addressSchema.safeParse(readAddress(formData, "billing"));
  if (!billing.success && !sameBilling) collect(errors, "billing.", billing.error);

  if (formData.get("terms") !== "on") errors.terms = ["Please accept the terms to place your order."];

  if (Object.keys(errors).length || !contact.success || !shipping.success || !billing.success) return { errors, data: null };
  return { errors, data: { ...contact.data, shipping: shipping.data, billing: billing.data } };
}

export async function checkoutAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await rateLimit("checkout", 10, 600))) return fail("Too many attempts. Please wait a few minutes.");

  const { errors, data } = readCheckout(formData);
  const shippingMethodId = value(formData, "shippingMethodId");
  if (!shippingMethodId) errors.shippingMethodId = ["Choose a delivery method."];
  if (!data || !shippingMethodId) return fail("Please check the highlighted fields.", errors);

  let target: string;
  try {
    const result = await placeOrder({ ...data, shippingMethodId });
    target = result.redirect;

    const user = await getUser();
    if (user && formData.get("saveAddress") === "on") {
      const count = await db.address.count({ where: { userId: user.id } });
      await db.address.create({ data: { ...data.shipping, userId: user.id, label: "Delivery", isDefault: count === 0 } });
    }
  } catch (error) {
    if (error instanceof OrderError) return fail(error.message);
    console.error("[checkout] failed", error);
    return fail("We could not place your order. Nothing was charged. Please try again.");
  }
  redirect(target);
}

/** Customer accepts a custom-order quote and pays for it. */
export async function acceptQuoteAction(requestToken: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await rateLimit("checkout", 10, 600))) return fail("Too many attempts. Please wait a few minutes.");
  const request = await db.customOrderRequest.findUnique({ where: { accessToken: requestToken }, select: { id: true } });
  if (!request) return fail("That request was not found.");

  const { errors, data } = readCheckout(formData);
  if (!data) return fail("Please check the highlighted fields.", errors);

  let target: string;
  try {
    target = (await placeQuoteOrder(request.id, data)).redirect;
  } catch (error) {
    if (error instanceof OrderError) return fail(error.message);
    console.error("[quote checkout] failed", error);
    return fail("We could not start your order. Nothing was charged. Please try again.");
  }
  redirect(target);
}

/** "Pay now" on the order page: first payment retry, or a requested pre-order balance. */
export async function payOrderAction(token: string, _prev: ActionState, _formData: FormData): Promise<ActionState> {
  if (!(await rateLimit("pay", 10, 600))) return fail("Too many attempts. Please wait a few minutes.");
  const order = await getOrderByToken(token);
  if (!order || !payableNow(order)) return fail("There is nothing to pay on this order right now.");

  let target: string;
  try {
    target = (await startPayment(order.id)).redirect;
  } catch (error) {
    if (error instanceof OrderError) return fail(error.message);
    console.error("[pay] failed", error);
    return fail("We could not start the payment. Please try again.");
  }
  redirect(target);
}

/** Customers can cancel only before any money has been received. After that, staff handle it. */
export async function cancelOwnOrderAction(token: string, _prev: ActionState, _formData: FormData): Promise<ActionState> {
  const order = await getOrderByToken(token);
  if (!order) return fail("That order was not found.");
  if (order.status !== "PENDING" || order.amountPaid > 0) return fail("This order can no longer be cancelled online. Please contact us.");
  try {
    await cancelOrder(order.id, { userId: order.userId, note: "Cancelled by customer before payment." });
  } catch (error) {
    if (error instanceof OrderError) return fail(error.message);
    throw error;
  }
  redirect(`/orders/${token}`);
}

const trackSchema = z.object({ number: z.string().min(4).max(30), email: emailSchema });

export async function trackOrderAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await rateLimit("track", 8, 600))) return fail("Too many attempts. Please wait a few minutes.");
  const parsed = trackSchema.safeParse({ number: value(formData, "number")?.toUpperCase(), email: value(formData, "email") });
  if (!parsed.success) return fail("Enter your order number and the email used for the order.");
  const order = await db.order.findFirst({ where: { number: parsed.data.number, email: { equals: parsed.data.email, mode: "insensitive" } }, select: { accessToken: true } });
  // Same message whether the number or the email is wrong, so order numbers cannot be probed.
  if (!order) return fail("We could not find an order with that number and email.");
  redirect(`/orders/${order.accessToken}`);
}
