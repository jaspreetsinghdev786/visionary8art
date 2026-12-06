"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSession, destroySession, getUser, hashPassword, hashToken, isStaff, newToken, verifyPassword } from "@/lib/auth";
import { done, fail, parseForm, type ActionState } from "@/lib/action";
import { audit } from "@/lib/audit";
import { rateLimit } from "@/lib/rate-limit";
import { siteUrl } from "@/lib/utils";
import { emailSchema, nameSchema, passwordSchema, safeNext } from "@/lib/validation";
import { attachCartToUser } from "@/services/cart";
import { sendEmail } from "@/services/email";

// Compared against when the email is unknown, so both paths take the same time.
const DUMMY_HASH = "$2b$12$CwTycUXWue0Thq9StjUM0uJ8rQG3x5fS1o0R0q3n5mXK7Qw3o0J0e";

const loginSchema = z.object({ email: emailSchema, password: z.string().min(1, "Enter your password.").max(200) });

export async function loginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { data, error } = parseForm(loginSchema, formData);
  if (error) return error;
  // Two limits: per address, and per account from any address.
  if (!(await rateLimit("login", 10, 900)) || !(await rateLimit("login-account", 10, 900, data.email))) {
    return fail("Too many sign-in attempts. Please wait 15 minutes.");
  }

  const user = await db.user.findUnique({ where: { email: data.email } });
  const valid = await verifyPassword(data.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !valid || user.status !== "ACTIVE") return fail("That email and password do not match an active account.");

  await createSession(user.id);
  await attachCartToUser(user.id);
  if (isStaff(user.role)) {
    await db.admin.updateMany({ where: { userId: user.id }, data: { lastLoginAt: new Date() } });
    await audit({ userId: user.id, action: "auth.login", entity: "User", entityId: user.id, summary: "Staff sign-in" });
  }
  redirect(safeNext(formData.get("next"), isStaff(user.role) ? "/admin" : "/account"));
}

const registerSchema = z.object({ name: nameSchema, email: emailSchema, password: passwordSchema });

export async function registerAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await rateLimit("register", 5, 3600))) return fail("Too many attempts. Please try again later.");
  const { data, error } = parseForm(registerSchema, formData);
  if (error) return error;

  const existing = await db.user.findUnique({ where: { email: data.email }, select: { id: true } });
  if (existing) return fail("An account with that email already exists. Sign in or reset your password.", { email: ["Already registered."] });

  const user = await db.user.create({
    data: {
      name: data.name,
      email: data.email,
      passwordHash: await hashPassword(data.password),
      customer: { create: { marketingOptIn: formData.get("marketing") === "on" } },
    },
  });
  if (formData.get("marketing") === "on") {
    await db.newsletterSubscriber.upsert({ where: { email: data.email }, update: { isSubscribed: true, unsubscribedAt: null }, create: { email: data.email, source: "register" } });
  }
  await createSession(user.id);
  await attachCartToUser(user.id);
  redirect(safeNext(formData.get("next")));
}

export async function logoutAction() {
  await destroySession();
  redirect("/");
}

export async function forgotPasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await rateLimit("forgot", 5, 3600))) return fail("Too many attempts. Please try again later.");
  const parsed = emailSchema.safeParse(String(formData.get("email") ?? "").trim());
  if (!parsed.success) return fail("Enter a valid email address.", { email: ["Enter a valid email address."] });

  const user = await db.user.findUnique({ where: { email: parsed.data } });
  if (user && user.status === "ACTIVE") {
    const token = newToken();
    await db.passwordResetToken.create({ data: { userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 60 * 60 * 1000) } });
    await sendEmail({ to: user.email, template: "password_reset", userId: user.id, vars: { name: user.name, resetUrl: siteUrl(`/reset-password?token=${token}`) } });
  }
  // Same answer either way, so this form cannot be used to find out who has an account.
  return done("If that email has an account, a reset link is on its way. It expires in 60 minutes.");
}

const resetSchema = z.object({ token: z.string().min(20).max(200), password: passwordSchema });

export async function resetPasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await rateLimit("reset", 10, 3600))) return fail("Too many attempts. Please try again later.");
  const { data, error } = parseForm(resetSchema, formData);
  if (error) return error;

  const passwordHash = await hashPassword(data.password);
  const ok = await db.$transaction(async (tx) => {
    // Claim the token so it can be used exactly once.
    const claimed = await tx.passwordResetToken.updateMany({ where: { tokenHash: hashToken(data.token), usedAt: null, expiresAt: { gt: new Date() } }, data: { usedAt: new Date() } });
    if (claimed.count !== 1) return false;
    const token = await tx.passwordResetToken.findUniqueOrThrow({ where: { tokenHash: hashToken(data.token) } });
    await tx.user.update({ where: { id: token.userId }, data: { passwordHash } });
    // Sign out everywhere: whoever had the old password loses access.
    await tx.session.deleteMany({ where: { userId: token.userId } });
    return true;
  });
  if (!ok) return fail("That reset link is invalid or has expired. Request a new one.");
  redirect("/login?reset=1");
}

const profileSchema = z.object({ name: nameSchema, phone: z.string().max(30).optional() });

export async function updateProfileAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getUser();
  if (!user) return fail("Please sign in again.");
  const { data, error } = parseForm(profileSchema, formData);
  if (error) return error;
  await db.user.update({ where: { id: user.id }, data: { name: data.name, phone: data.phone ?? null } });
  return done("Profile saved.");
}

const passwordChangeSchema = z.object({ current: z.string().min(1, "Enter your current password.").max(200), password: passwordSchema });

export async function changePasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getUser();
  if (!user) return fail("Please sign in again.");
  if (!(await rateLimit("password-change", 5, 900, user.id))) return fail("Too many attempts. Please wait 15 minutes.");
  const { data, error } = parseForm(passwordChangeSchema, formData);
  if (error) return error;

  const row = await db.user.findUniqueOrThrow({ where: { id: user.id }, select: { passwordHash: true } });
  if (!(await verifyPassword(data.current, row.passwordHash))) return fail("Your current password is not correct.", { current: ["Not correct."] });

  await db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(data.password) } });
  // Other devices are signed out; this one gets a fresh session.
  await db.session.deleteMany({ where: { userId: user.id } });
  await createSession(user.id);
  return done("Password changed. Other devices have been signed out.");
}
