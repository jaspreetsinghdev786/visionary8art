"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { getUser, newToken } from "@/lib/auth";
import { done, fail, type ActionState } from "@/lib/action";
import { isUploadUrl } from "@/lib/pricing";
import { rateLimit } from "@/lib/rate-limit";
import { siteUrl } from "@/lib/utils";
import { emailSchema, nameSchema, phoneSchema } from "@/lib/validation";
import { sendEmail } from "@/services/email";

const requestSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  phone: phoneSchema.optional(),
  categoryId: z.string().max(40).optional(),
  productSlug: z.string().max(120).optional(),
  description: z.string().min(20, "Tell us a little more about what you would like (at least 20 characters).").max(4000),
  size: z.string().max(200).optional(),
  colour: z.string().max(200).optional(),
  design: z.string().max(500).optional(),
  occasion: z.string().max(200).optional(),
  neededBy: z.string().max(20).optional(),
});

function reference() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return `CR-${Array.from(randomBytes(6), (byte) => alphabet[byte % alphabet.length]).join("")}`;
}

/** A customer sends a brief for a made-to-order piece. Staff review it and reply with a quote. */
export async function submitCustomRequestAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  // Honeypot field: people never see it.
  if (formData.get("website")) return fail("Something went wrong. Please try again.");
  if (!(await rateLimit("custom-request", 5, 3600))) return fail("Too many requests. Please try again later.");

  const raw: Record<string, string | undefined> = {};
  for (const key of Object.keys(requestSchema.shape)) {
    const value = formData.get(key);
    raw[key] = typeof value === "string" && value.trim() ? value.trim() : undefined;
  }
  const parsed = requestSchema.safeParse(raw);
  if (!parsed.success) {
    const errors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) (errors[String(issue.path[0])] ??= []).push(issue.message);
    return fail("Please check the highlighted fields.", errors);
  }
  const data = parsed.data;

  let neededBy: Date | null = null;
  if (data.neededBy) {
    neededBy = new Date(data.neededBy);
    if (Number.isNaN(neededBy.getTime())) return fail("Please check the highlighted fields.", { neededBy: ["Enter a valid date."] });
  }

  // Only files that came through our own upload endpoint are accepted.
  const attachments = formData
    .getAll("attachment")
    .filter((value): value is string => typeof value === "string" && isUploadUrl(value))
    .slice(0, 5);

  const [user, category, product] = await Promise.all([
    getUser(),
    data.categoryId ? db.category.findFirst({ where: { id: data.categoryId, isActive: true }, select: { id: true } }) : null,
    data.productSlug ? db.product.findFirst({ where: { slug: data.productSlug, status: "PUBLISHED" }, select: { id: true } }) : null,
  ]);

  const request = await db.customOrderRequest.create({
    data: {
      reference: reference(),
      accessToken: newToken(),
      userId: user?.id ?? null,
      name: data.name,
      email: data.email,
      phone: data.phone ?? null,
      categoryId: category?.id ?? null,
      productId: product?.id ?? null,
      description: data.description,
      size: data.size ?? null,
      colour: data.colour ?? null,
      design: data.design ?? null,
      occasion: data.occasion ?? null,
      neededBy,
      attachments: { create: attachments.map((url) => ({ kind: "REFERENCE" as const, url })) },
    },
  });

  await sendEmail({
    to: request.email,
    template: "custom_request_received",
    userId: user?.id,
    vars: { name: request.name, reference: request.reference, requestUrl: siteUrl(`/custom-order/${request.accessToken}`) },
  });
  redirect(`/custom-order/${request.accessToken}?sent=1`);
}

/** Customer reply on their request thread. The token in the URL is the credential. */
export async function postRequestMessageAction(token: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await rateLimit("request-message", 20, 3600))) return fail("Too many messages. Please try again later.");
  const body = String(formData.get("body") ?? "").trim();
  if (body.length < 2) return fail("Write a message first.");
  if (body.length > 2000) return fail("Keep your message under 2000 characters.");

  const request = await db.customOrderRequest.findUnique({ where: { accessToken: token }, select: { id: true, status: true } });
  if (!request) return fail("That request was not found.");
  if (["CANCELLED", "COMPLETED", "REJECTED"].includes(request.status)) return fail("This request is closed.");

  const user = await getUser();
  await db.customOrderMessage.create({ data: { requestId: request.id, fromAdmin: false, authorId: user?.id ?? null, body } });
  revalidatePath(`/custom-order/${token}`);
  return done("Message sent.");
}

/** Customer turns down a quote. */
export async function declineQuoteAction(token: string, _prev: ActionState, _formData: FormData): Promise<ActionState> {
  const changed = await db.customOrderRequest.updateMany({ where: { accessToken: token, status: "QUOTED" }, data: { status: "CANCELLED" } });
  if (changed.count !== 1) return fail("There is no open quote to decline.");
  revalidatePath(`/custom-order/${token}`);
  return done("Quote declined.");
}
