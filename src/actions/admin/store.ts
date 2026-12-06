"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { hashPassword, hashToken, newToken, requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { checkbox, done, fail, text, type ActionState } from "@/lib/action";
import { dateField, intField, isUniqueViolation, moneyField, safeHref, uploadedFiles } from "@/lib/admin";
import { storeImage, UploadError } from "@/lib/storage";
import { siteUrl } from "@/lib/utils";
import { emailSchema } from "@/lib/validation";
import { sendEmail } from "@/services/email";

type Errors = Record<string, string[]>;
const invalid = (errors: Errors) => fail("Please check the highlighted fields.", errors);
const hasErrors = (errors: Errors) => Object.keys(errors).length > 0;

// ───────────── Coupons ─────────────

const COUPON_TYPES = ["PERCENT", "FIXED", "FREE_SHIPPING"] as const;

export async function saveCouponAction(couponId: string | null, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin("coupons");
  const errors: Errors = {};
  const code = text(formData, "code")?.toUpperCase() ?? "";
  if (!/^[A-Z0-9][A-Z0-9_-]{2,29}$/.test(code)) errors.code = ["Use 3 to 30 letters, digits, dashes or underscores."];
  const type = COUPON_TYPES.find((candidate) => candidate === formData.get("type")) ?? "PERCENT";
  let value = 0;
  if (type === "PERCENT") {
    value = intField(formData, "value", errors, 1, 100) ?? 0;
    if (!value && !errors.value) errors.value = ["Enter a percentage from 1 to 100."];
  } else if (type === "FIXED") {
    value = moneyField(formData, "value", errors) ?? 0;
    if (!value && !errors.value) errors.value = ["Enter the discount amount."];
  }
  const minSubtotal = moneyField(formData, "minSubtotal", errors) ?? 0;
  const maxUses = intField(formData, "maxUses", errors, 1);
  const startsAt = dateField(formData, "startsAt", errors);
  const endsAt = dateField(formData, "endsAt", errors);
  if (startsAt && endsAt && endsAt < startsAt) errors.endsAt = ["The end date must be after the start date."];
  if (hasErrors(errors)) return invalid(errors);

  // The end date is inclusive: the coupon works until the end of that day.
  if (endsAt) endsAt.setUTCHours(23, 59, 59, 999);
  const data = { code, type, value, minSubtotal, maxUses, startsAt, endsAt, description: text(formData, "description"), isActive: checkbox(formData, "isActive") };
  try {
    const saved = couponId ? await db.coupon.update({ where: { id: couponId }, data }) : await db.coupon.create({ data });
    await audit({ userId: admin.id, action: couponId ? "coupon.update" : "coupon.create", entity: "Coupon", entityId: saved.id, summary: code });
  } catch (error) {
    if (isUniqueViolation(error)) return invalid({ code: ["That code already exists."] });
    throw error;
  }
  revalidatePath("/admin/coupons");
  if (couponId) redirect("/admin/coupons");
  return done("Coupon added.");
}

export async function deleteCouponAction(couponId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin("coupons");
  if (!checkbox(formData, "confirm")) return fail("Tick the box to confirm.");
  // Orders keep the code they used as text.
  await db.coupon.deleteMany({ where: { id: couponId } });
  await audit({ userId: admin.id, action: "coupon.delete", entity: "Coupon", entityId: couponId });
  revalidatePath("/admin/coupons");
  redirect("/admin/coupons");
}

// ───────────── Shipping ─────────────

export async function saveShippingMethodAction(methodId: string | null, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin("shipping");
  const errors: Errors = {};
  const name = text(formData, "name");
  if (!name || name.length > 80) errors.name = ["Enter a name of up to 80 characters."];
  const price = moneyField(formData, "price", errors);
  if (price == null && !errors.price) errors.price = ["Enter a price. Use 0 for free delivery."];
  const freeOver = moneyField(formData, "freeOver", errors);
  const minDays = intField(formData, "minDays", errors, 0, 365);
  const maxDays = intField(formData, "maxDays", errors, 0, 365);
  if (minDays != null && maxDays != null && minDays > maxDays) errors.maxDays = ["The longest time must not be shorter than the shortest."];
  const sortOrder = intField(formData, "sortOrder", errors, 0, 999) ?? 0;
  if (hasErrors(errors)) return invalid(errors);

  const data = { name: name!, price: price!, freeOver, minDays, maxDays, sortOrder, description: text(formData, "description"), isActive: checkbox(formData, "isActive") };
  const saved = methodId ? await db.shippingMethod.update({ where: { id: methodId }, data }) : await db.shippingMethod.create({ data });
  await audit({ userId: admin.id, action: methodId ? "shipping.update" : "shipping.create", entity: "ShippingMethod", entityId: saved.id, summary: saved.name });
  revalidatePath("/admin/shipping");
  if (methodId) redirect("/admin/shipping");
  return done("Delivery method added.");
}

export async function deleteShippingMethodAction(methodId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin("shipping");
  if (!checkbox(formData, "confirm")) return fail("Tick the box to confirm.");
  await db.shippingMethod.deleteMany({ where: { id: methodId } });
  await audit({ userId: admin.id, action: "shipping.delete", entity: "ShippingMethod", entityId: methodId });
  revalidatePath("/admin/shipping");
  redirect("/admin/shipping");
}

// ───────────── Inventory ─────────────

const STOCK_REASONS = ["RESTOCK", "ADJUSTMENT", "INITIAL"] as const;

export async function adjustInventoryAction(inventoryId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin("inventory");
  const errors: Errors = {};
  const isTracked = checkbox(formData, "isTracked");
  const quantity = intField(formData, "quantity", errors, 0, 100_000);
  const lowStockThreshold = intField(formData, "lowStockThreshold", errors, 0, 100_000) ?? 0;
  if (isTracked && quantity == null && !errors.quantity) errors.quantity = ["Enter the quantity on hand."];
  if (hasErrors(errors)) return invalid(errors);
  const reason = STOCK_REASONS.find((candidate) => candidate === formData.get("reason")) ?? "ADJUSTMENT";

  const result = await db.$transaction(async (tx) => {
    // Lock the row so a sale happening at the same moment cannot be overwritten.
    const rows = await tx.$queryRaw<{ quantity: number }[]>`SELECT "quantity" FROM "Inventory" WHERE "id" = ${inventoryId} FOR UPDATE`;
    if (!rows.length) return null;
    const before = rows[0].quantity;
    const after = isTracked ? quantity! : before;
    await tx.inventory.update({ where: { id: inventoryId }, data: { isTracked, quantity: after, lowStockThreshold } });
    if (after !== before) {
      await tx.inventoryTransaction.create({ data: { inventoryId, delta: after - before, balance: after, reason, note: text(formData, "note")?.slice(0, 300) ?? null, userId: admin.id } });
    }
    return { before, after };
  });
  if (!result) return fail("That stock record no longer exists.");
  await audit({ userId: admin.id, action: "inventory.adjust", entity: "Inventory", entityId: inventoryId, summary: isTracked ? `${result.before} to ${result.after}` : "Made to order (not tracked)" });
  revalidatePath("/admin/inventory");
  revalidatePath("/", "layout");
  return done("Stock saved.");
}

// ───────────── Reviews ─────────────

export async function moderateReviewAction(reviewId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin("reviews");
  const intent = formData.get("intent");
  if (intent === "delete") {
    await db.review.deleteMany({ where: { id: reviewId } });
    await audit({ userId: admin.id, action: "review.delete", entity: "Review", entityId: reviewId });
  } else if (intent === "APPROVED" || intent === "REJECTED" || intent === "PENDING") {
    await db.review.updateMany({ where: { id: reviewId }, data: { status: intent } });
    await audit({ userId: admin.id, action: "review.moderate", entity: "Review", entityId: reviewId, summary: intent });
  } else {
    return fail("Choose an action.");
  }
  revalidatePath("/admin/reviews");
  revalidatePath("/", "layout");
  return done(intent === "delete" ? "Review deleted." : "Review updated.");
}

// ───────────── Newsletter ─────────────

export async function setSubscriberAction(subscriberId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin("newsletter");
  const intent = formData.get("intent");
  if (intent === "delete") await db.newsletterSubscriber.deleteMany({ where: { id: subscriberId } });
  else if (intent === "unsubscribe") await db.newsletterSubscriber.updateMany({ where: { id: subscriberId }, data: { isSubscribed: false, unsubscribedAt: new Date() } });
  else return fail("Choose an action.");
  revalidatePath("/admin/newsletter");
  return done(intent === "delete" ? "Subscriber removed." : "Unsubscribed.");
}

// ───────────── Content: banners and quality features ─────────────

const PLACEMENTS = ["HOME_HERO", "HOME_PROMO", "ANNOUNCEMENT"] as const;

export async function saveBannerAction(bannerId: string | null, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin("content");
  const errors: Errors = {};
  const title = text(formData, "title");
  if (!title || title.length > 160) errors.title = ["Enter a title of up to 160 characters."];
  const rawHref = text(formData, "ctaHref");
  const ctaHref = safeHref(rawHref);
  if (rawHref && !ctaHref) errors.ctaHref = ["Use a site path such as /shop, or a full https:// link."];
  const sortOrder = intField(formData, "sortOrder", errors, 0, 999) ?? 0;
  if (hasErrors(errors)) return invalid(errors);

  try {
    const [file] = uploadedFiles(formData, "image");
    const imageUrl = file ? (await storeImage(file, "catalog")).url : undefined;
    const data = {
      title: title!,
      placement: PLACEMENTS.find((candidate) => candidate === formData.get("placement")) ?? "HOME_PROMO",
      eyebrow: text(formData, "eyebrow"),
      body: text(formData, "body"),
      ctaLabel: text(formData, "ctaLabel"),
      ctaHref,
      sortOrder,
      isActive: checkbox(formData, "isActive"),
      ...(imageUrl ? { imageUrl } : checkbox(formData, "removeImage") ? { imageUrl: null } : {}),
    };
    const saved = bannerId ? await db.banner.update({ where: { id: bannerId }, data }) : await db.banner.create({ data });
    await audit({ userId: admin.id, action: bannerId ? "banner.update" : "banner.create", entity: "Banner", entityId: saved.id, summary: saved.title });
  } catch (error) {
    if (error instanceof UploadError) return fail(error.message);
    throw error;
  }
  revalidatePath("/", "layout");
  if (bannerId) redirect("/admin/content");
  return done("Banner added.");
}

export async function deleteBannerAction(bannerId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin("content");
  if (!checkbox(formData, "confirm")) return fail("Tick the box to confirm.");
  await db.banner.deleteMany({ where: { id: bannerId } });
  await audit({ userId: admin.id, action: "banner.delete", entity: "Banner", entityId: bannerId });
  revalidatePath("/", "layout");
  redirect("/admin/content");
}

export async function saveQualityFeatureAction(featureId: string | null, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin("content");
  const errors: Errors = {};
  const title = text(formData, "title");
  if (!title || title.length > 120) errors.title = ["Enter a title of up to 120 characters."];
  const body = text(formData, "body");
  if (!body || body.length > 1000) errors.body = ["Enter a description of up to 1000 characters."];
  const sortOrder = intField(formData, "sortOrder", errors, 0, 999) ?? 0;
  if (hasErrors(errors)) return invalid(errors);

  const data = { title: title!, body: body!, sortOrder, isActive: checkbox(formData, "isActive") };
  const saved = featureId ? await db.qualityFeature.update({ where: { id: featureId }, data }) : await db.qualityFeature.create({ data });
  await audit({ userId: admin.id, action: featureId ? "quality.update" : "quality.create", entity: "QualityFeature", entityId: saved.id, summary: saved.title });
  revalidatePath("/", "layout");
  if (featureId) redirect("/admin/content");
  return done("Quality statement added.");
}

export async function deleteQualityFeatureAction(featureId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin("content");
  if (!checkbox(formData, "confirm")) return fail("Tick the box to confirm.");
  await db.qualityFeature.deleteMany({ where: { id: featureId } });
  revalidatePath("/", "layout");
  redirect("/admin/content");
}

export async function saveContentTextAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin("content");
  await db.siteSettings.update({
    where: { id: "default" },
    data: { tagline: text(formData, "tagline"), brandStory: text(formData, "brandStory"), qualityIntro: text(formData, "qualityIntro"), termsText: text(formData, "termsText") },
  });
  await audit({ userId: admin.id, action: "content.update", entity: "SiteSettings", entityId: "default", summary: "Brand story, quality intro, terms" });
  revalidatePath("/", "layout");
  return done("Content saved.");
}

// ───────────── Email templates ─────────────

export async function saveEmailTemplateAction(templateId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin("emailTemplates");
  const errors: Errors = {};
  const subject = text(formData, "subject");
  if (!subject || subject.length > 200) errors.subject = ["Enter a subject of up to 200 characters."];
  const body = text(formData, "body");
  if (!body || body.length > 10_000) errors.body = ["Enter the message text."];
  if (hasErrors(errors)) return invalid(errors);
  const saved = await db.emailTemplate.update({ where: { id: templateId }, data: { subject: subject!, body: body!, isActive: checkbox(formData, "isActive") } });
  await audit({ userId: admin.id, action: "emailTemplate.update", entity: "EmailTemplate", entityId: templateId, summary: saved.key });
  revalidatePath("/admin/email-templates");
  return done("Template saved.");
}

// ───────────── Site and payment settings ─────────────

export async function saveSettingsAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin("settings");
  const errors: Errors = {};
  const storeName = text(formData, "storeName");
  if (!storeName || storeName.length > 80) errors.storeName = ["Enter the store name."];
  const currency = text(formData, "currency")?.toUpperCase() ?? "";
  const locale = text(formData, "locale") ?? "";
  try {
    new Intl.NumberFormat(locale, { style: "currency", currency });
  } catch {
    errors.currency = ["Use a 3-letter currency code (such as CAD) and a locale (such as en-CA)."];
  }
  const supportEmail = text(formData, "supportEmail");
  if (supportEmail && !emailSchema.safeParse(supportEmail).success) errors.supportEmail = ["Enter a valid email address."];
  // WhatsApp links need the full international number as digits only.
  const whatsappNumber = text(formData, "whatsappNumber")?.replace(/[\s()+-]/g, "") ?? null;
  if (whatsappNumber && !/^[1-9]\d{7,14}$/.test(whatsappNumber)) errors.whatsappNumber = ["Enter the full number with country code, for example +91 98765 43210."];
  const facebookUrl = text(formData, "facebookUrl");
  if (facebookUrl && !/^https:\/\/(www\.|m\.)?facebook\.com\/[^\s]+$/i.test(facebookUrl)) errors.facebookUrl = ["Paste the full page address, starting with https://www.facebook.com/"];
  const giftWrapPrice = moneyField(formData, "giftWrapPrice", errors) ?? 0;
  if (hasErrors(errors)) return invalid(errors);

  const bankTransferEnabled = checkbox(formData, "bankTransferEnabled");
  const bankTransferInstructions = text(formData, "bankTransferInstructions");
  if (bankTransferEnabled && !bankTransferInstructions) return invalid({ bankTransferInstructions: ["Add the transfer instructions customers should follow."] });

  if (currency !== (await db.siteSettings.findUniqueOrThrow({ where: { id: "default" }, select: { currency: true } })).currency) {
    const orders = await db.order.count();
    if (orders) return invalid({ currency: ["The currency cannot change once orders exist: stored amounts would be misread."] });
  }

  await db.siteSettings.update({
    where: { id: "default" },
    data: {
      storeName: storeName!,
      currency,
      locale,
      supportEmail: supportEmail?.toLowerCase() ?? null,
      supportPhone: text(formData, "supportPhone"),
      instagramHandle: text(formData, "instagramHandle")?.replace(/^@/, "") ?? null,
      whatsappNumber,
      facebookUrl,
      giftWrapEnabled: checkbox(formData, "giftWrapEnabled"),
      giftWrapPrice,
      stripeEnabled: checkbox(formData, "stripeEnabled"),
      bankTransferEnabled,
      bankTransferInstructions,
      seoTitle: text(formData, "seoTitle"),
      seoDescription: text(formData, "seoDescription"),
    },
  });
  await audit({ userId: admin.id, action: "settings.update", entity: "SiteSettings", entityId: "default" });
  revalidatePath("/", "layout");
  return done("Settings saved.");
}

// ───────────── Customers ─────────────

export async function saveCustomerAction(userId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin("customers");
  const user = await db.user.findFirst({ where: { id: userId, role: "CUSTOMER" }, select: { id: true, email: true } });
  if (!user) return fail("That customer no longer exists.");
  const status = formData.get("status") === "SUSPENDED" ? "SUSPENDED" : "ACTIVE";
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { status } });
    await tx.customer.upsert({ where: { userId }, update: { notes: text(formData, "notes")?.slice(0, 4000) ?? null }, create: { userId, notes: text(formData, "notes")?.slice(0, 4000) ?? null } });
    // A suspended customer is signed out everywhere.
    if (status === "SUSPENDED") await tx.session.deleteMany({ where: { userId } });
  });
  await audit({ userId: admin.id, action: "customer.update", entity: "User", entityId: userId, summary: `${user.email}: ${status}` });
  revalidatePath(`/admin/customers/${userId}`);
  return done("Customer saved.");
}

// ───────────── Admin users and roles ─────────────

const STAFF_ROLES = ["STAFF", "ADMIN", "SUPER_ADMIN"] as const;

/** Sends a set-password link instead of ever handling a password for someone else. */
async function sendSetPasswordLink(user: { id: string; email: string; name: string }) {
  const token = newToken();
  await db.passwordResetToken.create({ data: { userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 24 * 3_600_000) } });
  await sendEmail({ to: user.email, template: "password_reset", userId: user.id, vars: { name: user.name, resetUrl: siteUrl(`/reset-password?token=${token}`) } });
}

export async function inviteAdminAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin("adminUsers");
  const errors: Errors = {};
  const name = text(formData, "name");
  if (!name || name.length > 80) errors.name = ["Enter their name."];
  const email = emailSchema.safeParse(text(formData, "email") ?? "");
  if (!email.success) errors.email = ["Enter a valid email address."];
  if (hasErrors(errors)) return invalid(errors);
  const role = STAFF_ROLES.find((candidate) => candidate === formData.get("role")) ?? "STAFF";

  const existing = await db.user.findUnique({ where: { email: email.data! }, select: { id: true, role: true } });
  if (existing && existing.role !== "CUSTOMER") return invalid({ email: ["That person already has staff access."] });

  // New accounts get a random password nobody knows; the emailed link lets them choose their own.
  const user = existing
    ? await db.user.update({ where: { id: existing.id }, data: { role, admin: { create: { title: text(formData, "title") } } } })
    : await db.user.create({ data: { email: email.data!, name: name!, role, passwordHash: await hashPassword(newToken()), admin: { create: { title: text(formData, "title") } } } });
  // Existing sessions were issued for a customer; make them sign in again as staff.
  await db.session.deleteMany({ where: { userId: user.id } });
  await sendSetPasswordLink(user);
  await audit({ userId: admin.id, action: "admin.invite", entity: "User", entityId: user.id, summary: `${user.email} as ${role}` });
  revalidatePath("/admin/users");
  return done("Invitation sent. They choose their own password from the emailed link.");
}

export async function updateAdminAction(userId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin("adminUsers");
  if (userId === admin.id) return fail("You cannot change your own role or access. Ask another super admin.");
  const target = await db.user.findUnique({ where: { id: userId }, select: { email: true, role: true, status: true } });
  if (!target || target.role === "CUSTOMER") return fail("That staff account no longer exists.");

  const intent = formData.get("intent");
  const role = intent === "remove" ? "CUSTOMER" : (STAFF_ROLES.find((candidate) => candidate === formData.get("role")) ?? target.role);
  const status = formData.get("status") === "SUSPENDED" ? "SUSPENDED" : "ACTIVE";

  // Never leave the store without an active super admin.
  if (target.role === "SUPER_ADMIN" && (role !== "SUPER_ADMIN" || status !== "ACTIVE")) {
    const others = await db.user.count({ where: { role: "SUPER_ADMIN", status: "ACTIVE", id: { not: userId } } });
    if (!others) return fail("At least one active super admin is required.");
  }

  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { role, status } });
    if (role === "CUSTOMER") await tx.admin.deleteMany({ where: { userId } });
    else await tx.admin.updateMany({ where: { userId }, data: { title: text(formData, "title") } });
    // Permission changes take effect at once: existing sessions end.
    if (role !== target.role || status !== target.status) await tx.session.deleteMany({ where: { userId } });
  });
  await audit({ userId: admin.id, action: "admin.update", entity: "User", entityId: userId, summary: `${target.email}: ${role}, ${status}` });
  revalidatePath("/admin/users");
  return done(role === "CUSTOMER" ? "Staff access removed." : "Staff account saved.");
}
