"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { checkbox, done, fail, text, type ActionState } from "@/lib/action";
import { dateField, moneyField, uploadedFiles } from "@/lib/admin";
import { storeImage, UploadError } from "@/lib/storage";
import { formatDate, formatMoney, siteUrl } from "@/lib/utils";
import { sendEmail } from "@/services/email";
import { cancelOrder, OrderError, refundOrder, settlePayment, startPayment, updateOrderStatus } from "@/services/orders";
import { getSettings } from "@/services/settings";

const ORDER_STATUSES = ["PENDING", "CONFIRMED", "PROCESSING", "CUSTOMIZATION_IN_PROGRESS", "READY_TO_SHIP", "SHIPPED", "DELIVERED"] as const;
const PREORDER_STATUSES = ["CONFIRMED", "IN_PRODUCTION", "READY"] as const;

type Errors = Record<string, string[]>;

/** Business-rule failures become a message on the form; anything else is a real error. */
async function attempt(run: () => Promise<unknown>, success: string): Promise<ActionState> {
  try {
    await run();
  } catch (error) {
    if (error instanceof OrderError) return fail(error.message);
    throw error;
  }
  return done(success);
}

function refreshOrder(orderId: string) {
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/admin/orders");
  revalidatePath("/admin/preorders");
  revalidatePath("/admin");
}

// ───────────── Orders ─────────────

export async function updateOrderStatusAction(orderId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin("orders");
  const status = formData.get("status");
  if (!ORDER_STATUSES.includes(status as (typeof ORDER_STATUSES)[number])) return fail("Choose a status.");
  const trackingUrl = text(formData, "trackingUrl");
  if (trackingUrl && !/^https:\/\//i.test(trackingUrl)) return fail("Please check the highlighted fields.", { trackingUrl: ["The tracking link must start with https://"] });

  const result = await attempt(
    () =>
      updateOrderStatus(orderId, status as (typeof ORDER_STATUSES)[number], admin.id, {
        note: text(formData, "note")?.slice(0, 1000) ?? undefined,
        carrier: text(formData, "carrier")?.slice(0, 80) ?? undefined,
        trackingNumber: text(formData, "trackingNumber")?.slice(0, 120) ?? undefined,
        trackingUrl: trackingUrl ?? undefined,
      }),
    "Order updated. The customer has been emailed.",
  );
  refreshOrder(orderId);
  return result;
}

export async function saveInternalNoteAction(orderId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin("orders");
  await db.order.update({ where: { id: orderId }, data: { internalNote: text(formData, "internalNote")?.slice(0, 4000) ?? null } });
  refreshOrder(orderId);
  return done("Note saved. Customers never see it.");
}

export async function cancelOrderAction(orderId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin("orders");
  if (!checkbox(formData, "confirm")) return fail("Tick the box to confirm.");
  const result = await attempt(async () => {
    const order = await cancelOrder(orderId, { userId: admin.id, note: text(formData, "note")?.slice(0, 1000) ?? undefined });
    await audit({ userId: admin.id, action: "order.cancel", entity: "Order", entityId: orderId, summary: `Cancelled ${order.number}` });
  }, "Order cancelled. Stock and pre-order places were released. Money is not moved: refund separately if it was paid.");
  refreshOrder(orderId);
  return result;
}

export async function refundOrderAction(orderId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin("refunds");
  if (!checkbox(formData, "confirm")) return fail("Tick the box to confirm.");
  const errors: Errors = {};
  const amount = moneyField(formData, "amount", errors);
  if (!amount) return fail("Please check the highlighted fields.", { amount: errors.amount ?? ["Enter the amount to refund."] });
  const result = await attempt(() => refundOrder(orderId, amount, admin.id, text(formData, "note")?.slice(0, 500) ?? undefined), "Refund recorded.");
  refreshOrder(orderId);
  return result;
}

/** Staff confirm that a bank transfer has arrived. This is the only way a bank-transfer payment settles. */
export async function confirmBankPaymentAction(paymentId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin("orders");
  if (!checkbox(formData, "confirm")) return fail("Tick the box to confirm the money has arrived.");
  const payment = await db.payment.findUnique({ where: { id: paymentId }, select: { orderId: true, provider: true, state: true, amount: true } });
  if (!payment || payment.provider !== "bank_transfer") return fail("Only bank transfers are confirmed here. Card payments are confirmed by Stripe.");
  if (payment.state !== "PENDING") return fail("This payment is no longer waiting.");
  const settled = await settlePayment({ paymentId, amount: payment.amount, eventId: null, adminId: admin.id });
  refreshOrder(payment.orderId);
  return settled ? done("Payment confirmed. The customer has been emailed.") : fail("This payment was already settled.");
}

// ───────────── Pre-orders ─────────────

export async function updatePreorderAction(preorderId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin("preorders");
  const errors: Errors = {};
  const expectedAt = dateField(formData, "expectedAt", errors);
  if (errors.expectedAt) return fail("Please check the highlighted fields.", errors);
  const status = formData.get("status");
  const note = text(formData, "note")?.slice(0, 1000) ?? "";

  const preorder = await db.preOrder.findUnique({
    where: { id: preorderId },
    include: { orderItem: { select: { productName: true, order: { select: { id: true, number: true, email: true, customerName: true, userId: true, accessToken: true, total: true, amountPaid: true, status: true, paymentProvider: true } } } } },
  });
  if (!preorder) return fail("That pre-order no longer exists.");
  const order = preorder.orderItem.order;
  if (["CANCELLED", "CONVERTED"].includes(preorder.status)) return fail("This pre-order is closed.");
  if (preorder.status === "AWAITING_PAYMENT") return fail("The deposit has not been paid yet.");

  const outstanding = order.total - order.amountPaid;
  let next = preorder.status;
  if (status === "BALANCE_DUE") {
    if (outstanding <= 0) return fail("Nothing is outstanding on this order.");
    next = "BALANCE_DUE";
  } else if (PREORDER_STATUSES.includes(status as (typeof PREORDER_STATUSES)[number])) {
    next = status as (typeof PREORDER_STATUSES)[number];
  }

  await db.preOrder.update({ where: { id: preorderId }, data: { status: next, expectedAt, notifiedAt: new Date() } });
  // Bank transfer has no "pay" button: open the balance payment now, so the customer sees the
  // transfer details on their order page and staff can confirm the funds when they arrive.
  if (next === "BALANCE_DUE" && order.paymentProvider === "bank_transfer") {
    const open = await db.payment.count({ where: { orderId: order.id, provider: "bank_transfer", state: "PENDING" } });
    if (!open) await startPayment(order.id);
  }
  const settings = await getSettings();
  const lines = [
    next === "BALANCE_DUE" ? `The remaining balance of ${formatMoney(outstanding, settings.currency, settings.locale)} is now due. You can pay it from your order page.` : "",
    next === "IN_PRODUCTION" ? "Your piece is now being made." : "",
    next === "READY" ? "Your piece is ready." : "",
    note,
  ].filter(Boolean);
  await sendEmail({
    to: order.email,
    template: "preorder_update",
    userId: order.userId,
    orderId: order.id,
    vars: { name: order.customerName, orderNumber: order.number, note: lines.join("\n"), expectedDate: expectedAt ? formatDate(expectedAt, settings.locale) : "To be confirmed", orderUrl: siteUrl(`/orders/${order.accessToken}`) },
  });
  await audit({ userId: admin.id, action: "preorder.update", entity: "PreOrder", entityId: preorderId, summary: `${order.number} ${preorder.orderItem.productName}: ${next}` });
  refreshOrder(order.id);
  return done("Pre-order updated. The customer has been emailed.");
}

// ───────────── Custom order requests ─────────────

async function loadRequest(requestId: string) {
  return db.customOrderRequest.findUnique({ where: { id: requestId }, select: { id: true, status: true, reference: true, name: true, email: true, userId: true, accessToken: true } });
}

type LoadedRequest = NonNullable<Awaited<ReturnType<typeof loadRequest>>>;

function notifyRequest(request: LoadedRequest, note: string) {
  return sendEmail({ to: request.email, template: "custom_request_update", userId: request.userId, vars: { name: request.name, reference: request.reference, note, requestUrl: siteUrl(`/custom-order/${request.accessToken}`) } });
}

function refreshRequest(request: LoadedRequest) {
  revalidatePath(`/admin/custom-orders/${request.id}`);
  revalidatePath("/admin/custom-orders");
  revalidatePath(`/custom-order/${request.accessToken}`);
}

export async function reviewRequestAction(requestId: string, _prev: ActionState, _formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin("customOrders");
  const changed = await db.customOrderRequest.updateMany({ where: { id: requestId, status: "SUBMITTED" }, data: { status: "IN_REVIEW" } });
  if (changed.count !== 1) return fail("This request is already past that step.");
  const request = (await loadRequest(requestId))!;
  await audit({ userId: admin.id, action: "customRequest.review", entity: "CustomOrderRequest", entityId: requestId, summary: request.reference });
  refreshRequest(request);
  return done("Marked as in review.");
}

export async function sendQuoteAction(requestId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin("customOrders");
  const errors: Errors = {};
  const amount = moneyField(formData, "amount", errors);
  if (!amount && !errors.amount) errors.amount = ["Enter the quote amount, delivery included."];
  const validUntil = dateField(formData, "validUntil", errors);
  if (validUntil && validUntil < new Date()) errors.validUntil = ["Choose a future date."];
  if (Object.keys(errors).length) return fail("Please check the highlighted fields.", errors);

  const note = text(formData, "note")?.slice(0, 2000) ?? null;
  // A request that already became an order cannot be re-quoted.
  const changed = await db.customOrderRequest.updateMany({
    where: { id: requestId, status: { in: ["SUBMITTED", "IN_REVIEW", "QUOTED"] }, order: null },
    data: { status: "QUOTED", quoteAmount: amount, quoteNote: note, quoteValidUntil: validUntil },
  });
  if (changed.count !== 1) return fail("This request can no longer be quoted.");
  const request = (await loadRequest(requestId))!;
  const settings = await getSettings();
  const price = formatMoney(amount!, settings.currency, settings.locale);
  await notifyRequest(request, `Your quote is ready: ${price}, delivery included.${validUntil ? ` Valid until ${formatDate(validUntil, settings.locale)}.` : ""}${note ? `\n\n${note}` : ""}`);
  await audit({ userId: admin.id, action: "customRequest.quote", entity: "CustomOrderRequest", entityId: requestId, summary: `${request.reference}: ${price}` });
  refreshRequest(request);
  return done("Quote sent to the customer.");
}

export async function rejectRequestAction(requestId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin("customOrders");
  if (!checkbox(formData, "confirm")) return fail("Tick the box to confirm.");
  const reason = text(formData, "reason")?.slice(0, 1000);
  if (!reason) return fail("Please check the highlighted fields.", { reason: ["Tell the customer why."] });
  const changed = await db.customOrderRequest.updateMany({ where: { id: requestId, status: { in: ["SUBMITTED", "IN_REVIEW", "QUOTED"] }, order: null }, data: { status: "REJECTED", rejectionReason: reason } });
  if (changed.count !== 1) return fail("This request can no longer be declined.");
  const request = (await loadRequest(requestId))!;
  await notifyRequest(request, `We are not able to take this request on.\n\n${reason}`);
  await audit({ userId: admin.id, action: "customRequest.reject", entity: "CustomOrderRequest", entityId: requestId, summary: request.reference });
  refreshRequest(request);
  return done("Request declined. The customer has been emailed.");
}

export async function setRequestProductionAction(requestId: string, _prev: ActionState, _formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin("customOrders");
  const changed = await db.customOrderRequest.updateMany({ where: { id: requestId, status: "PAID" }, data: { status: "IN_PRODUCTION" } });
  if (changed.count !== 1) return fail("Production starts once the order has been paid.");
  const request = (await loadRequest(requestId))!;
  await notifyRequest(request, "Your piece is now in production.");
  await audit({ userId: admin.id, action: "customRequest.production", entity: "CustomOrderRequest", entityId: requestId, summary: request.reference });
  refreshRequest(request);
  return done("Marked as in production. The customer has been emailed.");
}

export async function sendRequestMessageAction(requestId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin("customOrders");
  const body = text(formData, "body");
  if (!body || body.length > 2000) return fail("Write a message of up to 2000 characters.");
  const request = await loadRequest(requestId);
  if (!request) return fail("That request no longer exists.");
  await db.customOrderMessage.create({ data: { requestId, fromAdmin: true, authorId: admin.id, body } });
  await notifyRequest(request, `New message from us:\n\n${body}`);
  refreshRequest(request);
  return done("Message sent.");
}

export async function addDesignPreviewAction(requestId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin("customOrders");
  const files = uploadedFiles(formData, "previews").slice(0, 6);
  if (!files.length) return fail("Choose at least one image.");
  const request = await loadRequest(requestId);
  if (!request) return fail("That request no longer exists.");
  try {
    for (const file of files) {
      const stored = await storeImage(file, "previews");
      await db.customOrderAttachment.create({ data: { requestId, kind: "DESIGN_PREVIEW", url: stored.url } });
    }
  } catch (error) {
    if (error instanceof UploadError) return fail(error.message);
    throw error;
  }
  await notifyRequest(request, "We have added a design preview to your request.");
  await audit({ userId: admin.id, action: "customRequest.preview", entity: "CustomOrderRequest", entityId: requestId, summary: `${request.reference}: ${files.length} preview(s)` });
  refreshRequest(request);
  return done("Preview added. The customer has been emailed.");
}

export async function deleteDesignPreviewAction(attachmentId: string, _prev: ActionState, _formData: FormData): Promise<ActionState> {
  await requireAdmin("customOrders");
  const attachment = await db.customOrderAttachment.findFirst({ where: { id: attachmentId, kind: "DESIGN_PREVIEW" }, select: { requestId: true } });
  if (!attachment) return fail("That preview no longer exists.");
  await db.customOrderAttachment.delete({ where: { id: attachmentId } });
  const request = await loadRequest(attachment.requestId);
  if (request) refreshRequest(request);
  return done("Preview removed.");
}
