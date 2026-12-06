import "server-only";
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/lib/db";
import type { Role } from "@/generated/prisma/enums";

const SESSION_COOKIE = "v8a_session";
const SESSION_DAYS = 30;

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function newToken() {
  return randomBytes(32).toString("base64url");
}

export function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

/** Only a hash of the session token is stored, so a database leak cannot be replayed as a login. */
export async function createSession(userId: string) {
  const token = newToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  const userAgent = (await headers()).get("user-agent")?.slice(0, 250) ?? null;
  await db.session.create({ data: { tokenHash: hashToken(token), userId, expiresAt, userAgent } });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  store.delete(SESSION_COOKIE);
}

export type SessionUser = { id: string; email: string; name: string; phone: string | null; role: Role };

/** The signed-in user for this request, or null. Deduplicated per request. */
export const getUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    select: {
      expiresAt: true,
      user: { select: { id: true, email: true, name: true, phone: true, role: true, status: true } },
    },
  });
  if (!session || session.expiresAt < new Date() || session.user.status !== "ACTIVE") return null;
  const { status: _status, ...user } = session.user;
  return user;
});

export async function requireUser(next = "/account") {
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

// ───────────── Role-based access control ─────────────

export type Permission =
  | "dashboard"
  | "orders"
  | "refunds"
  | "preorders"
  | "customOrders"
  | "inventory"
  | "reviews"
  | "customers"
  | "catalog"
  | "coupons"
  | "shipping"
  | "content"
  | "newsletter"
  | "emailTemplates"
  | "settings"
  | "adminUsers"
  | "auditLog";

const STAFF: Permission[] = ["dashboard", "orders", "preorders", "customOrders", "inventory", "reviews", "customers"];
const ADMIN: Permission[] = [...STAFF, "refunds", "catalog", "coupons", "shipping", "content", "newsletter", "emailTemplates"];
const SUPER_ADMIN: Permission[] = [...ADMIN, "settings", "adminUsers", "auditLog"];

const PERMISSIONS: Record<Role, Permission[]> = { CUSTOMER: [], STAFF, ADMIN, SUPER_ADMIN };

export function can(role: Role, permission: Permission) {
  return PERMISSIONS[role].includes(permission);
}

export function isStaff(role: Role) {
  return role !== "CUSTOMER";
}

/**
 * Gate for every admin page and every admin server action.
 * Signed-out visitors go to the login page; signed-in users without the permission get a 404,
 * so the admin area is not discoverable.
 */
export async function requireAdmin(permission: Permission = "dashboard") {
  const user = await getUser();
  if (!user) redirect("/login?next=/admin");
  if (!can(user.role, permission)) {
    const { notFound } = await import("next/navigation");
    notFound();
  }
  return user;
}
