"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { done, fail, type ActionState } from "@/lib/action";
import { rateLimit } from "@/lib/rate-limit";
import { addressSchema, readAddress } from "@/lib/validation";

export async function saveAddressAction(addressId: string | null, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getUser();
  if (!user) return fail("Please sign in again.");

  const parsed = addressSchema.safeParse(readAddress(formData, "address"));
  if (!parsed.success) {
    const errors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) (errors[`address.${String(issue.path[0])}`] ??= []).push(issue.message);
    return fail("Please check the highlighted fields.", errors);
  }
  const label = String(formData.get("label") ?? "").trim().slice(0, 40) || null;
  const makeDefault = formData.get("isDefault") === "on";

  await db.$transaction(async (tx) => {
    const count = await tx.address.count({ where: { userId: user.id } });
    const isDefault = makeDefault || count === 0;
    if (isDefault) await tx.address.updateMany({ where: { userId: user.id }, data: { isDefault: false } });
    if (addressId) {
      // The userId in the filter is the ownership check.
      await tx.address.updateMany({ where: { id: addressId, userId: user.id }, data: { ...parsed.data, phone: parsed.data.phone ?? null, line2: parsed.data.line2 ?? null, postalCode: parsed.data.postalCode ?? null, label, isDefault } });
    } else {
      await tx.address.create({ data: { ...parsed.data, userId: user.id, label, isDefault } });
    }
  });
  revalidatePath("/account/addresses");
  redirect("/account/addresses");
}

export async function deleteAddressAction(addressId: string, _prev: ActionState, _formData: FormData): Promise<ActionState> {
  const user = await getUser();
  if (!user) return fail("Please sign in again.");
  await db.address.deleteMany({ where: { id: addressId, userId: user.id } });
  revalidatePath("/account/addresses");
  return done("Address removed.");
}

/** Adds or removes a product from the signed-in user's wishlist. */
export async function toggleWishlistAction(productId: string) {
  const user = await getUser();
  if (!user) return { ok: false as const, signIn: true };
  if (typeof productId !== "string") return { ok: false as const, signIn: false };

  const existing = await db.wishlist.findUnique({ where: { userId_productId: { userId: user.id, productId } } });
  if (existing) {
    await db.wishlist.delete({ where: { id: existing.id } });
  } else {
    const product = await db.product.findFirst({ where: { id: productId, status: "PUBLISHED" }, select: { id: true } });
    if (!product) return { ok: false as const, signIn: false };
    await db.wishlist.create({ data: { userId: user.id, productId } });
  }
  revalidatePath("/account/wishlist");
  return { ok: true as const, saved: !existing };
}

const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1, "Choose a rating.").max(5),
  title: z.string().max(120).optional(),
  body: z.string().min(10, "Tell us a little more (at least 10 characters).").max(2000),
});

/** Reviews come only from signed-in customers who bought the product, and appear after staff approve them. */
export async function submitReviewAction(productId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getUser();
  if (!user) return fail("Sign in to leave a review.");
  if (!(await rateLimit("review", 5, 3600, user.id))) return fail("Too many reviews in a short time. Please try again later.");

  const parsed = reviewSchema.safeParse({
    rating: formData.get("rating") ?? undefined,
    title: String(formData.get("title") ?? "").trim() || undefined,
    body: String(formData.get("body") ?? "").trim(),
  });
  if (!parsed.success) {
    const errors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) (errors[String(issue.path[0])] ??= []).push(issue.message);
    return fail("Please check the highlighted fields.", errors);
  }

  const bought = await db.orderItem.findFirst({
    where: { productId, order: { userId: user.id, paymentStatus: { in: ["PAID", "PARTIALLY_PAID"] }, status: { notIn: ["CANCELLED", "REFUNDED"] } } },
    select: { id: true },
  });
  if (!bought) return fail("Only customers who bought this piece can review it.");
  if (await db.review.findFirst({ where: { productId, userId: user.id }, select: { id: true } })) return fail("You have already reviewed this piece.");

  await db.review.create({ data: { productId, userId: user.id, authorName: user.name, rating: parsed.data.rating, title: parsed.data.title ?? null, body: parsed.data.body, isVerified: true } });
  return done("Thank you. Your review will appear once it has been approved.");
}
