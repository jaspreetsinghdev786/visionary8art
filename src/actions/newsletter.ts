"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { done, fail, type ActionState } from "@/lib/action";
import { rateLimit } from "@/lib/rate-limit";

const email = z.email().max(200);

export async function subscribeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  // Honeypot: real visitors never fill this hidden field.
  if (formData.get("company")) return done("Thank you. You are on the list.");
  if (!(await rateLimit("newsletter", 5, 300))) return fail("Too many attempts. Please try again later.");

  const parsed = email.safeParse(String(formData.get("email") ?? "").trim().toLowerCase());
  if (!parsed.success) return fail("Enter a valid email address.");

  await db.newsletterSubscriber.upsert({
    where: { email: parsed.data },
    update: { isSubscribed: true, unsubscribedAt: null },
    create: { email: parsed.data, source: "website" },
  });
  return done("Thank you. You are on the list.");
}
