import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { AdminNav } from "@/components/admin/admin-nav";
import { logoutAction } from "@/actions/auth";
import { can, requireAdmin, type Permission } from "@/lib/auth";
import { humanize } from "@/lib/utils";
import { getSettings } from "@/services/settings";

export const metadata: Metadata = { title: { default: "Admin", template: "%s | Admin" }, robots: { index: false, follow: false } };

const groups: { label: string; links: { href: string; label: string; permission: Permission }[] }[] = [
  {
    label: "Sales",
    links: [
      { href: "/admin", label: "Overview", permission: "dashboard" },
      { href: "/admin/orders", label: "Orders", permission: "orders" },
      { href: "/admin/preorders", label: "Pre-orders", permission: "preorders" },
      { href: "/admin/custom-orders", label: "Custom orders", permission: "customOrders" },
      { href: "/admin/customers", label: "Customers", permission: "customers" },
    ],
  },
  {
    label: "Catalogue",
    links: [
      { href: "/admin/products", label: "Products", permission: "catalog" },
      { href: "/admin/categories", label: "Categories", permission: "catalog" },
      { href: "/admin/collections", label: "Collections", permission: "catalog" },
      { href: "/admin/inventory", label: "Inventory", permission: "inventory" },
      { href: "/admin/reviews", label: "Reviews", permission: "reviews" },
    ],
  },
  {
    label: "Store",
    links: [
      { href: "/admin/coupons", label: "Coupons", permission: "coupons" },
      { href: "/admin/shipping", label: "Shipping", permission: "shipping" },
      { href: "/admin/content", label: "Content & banners", permission: "content" },
      { href: "/admin/newsletter", label: "Newsletter", permission: "newsletter" },
      { href: "/admin/email-templates", label: "Email", permission: "emailTemplates" },
    ],
  },
  {
    label: "System",
    links: [
      { href: "/admin/users", label: "Staff & roles", permission: "adminUsers" },
      { href: "/admin/settings", label: "Settings & payments", permission: "settings" },
      { href: "/admin/audit-log", label: "Audit log", permission: "auditLog" },
    ],
  },
];

/**
 * Every admin page sits under this layout, and each page and server action also calls
 * requireAdmin with its own permission: the layout alone is not the access check.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const [user, settings] = await Promise.all([requireAdmin("dashboard"), getSettings()]);
  const visible = groups.map((group) => ({ ...group, links: group.links.filter((link) => can(user.role, link.permission)) })).filter((group) => group.links.length);

  return (
    <div className="min-h-dvh bg-paper lg:grid lg:grid-cols-[16rem_1fr]">
      <a href="#admin-main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-sm focus:bg-ink focus:px-3 focus:py-2 focus:text-paper">
        Skip to content
      </a>
      <aside className="sticky top-0 z-30 border-b border-line bg-card lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between gap-3 px-5 py-3 lg:py-5">
          <Link href="/admin" className="flex items-center gap-3" aria-label={`${settings.storeName} admin overview`}>
            <Image src="/brand/logo.png" alt="" width={900} height={305} className="h-9 w-auto" />
            <span className="rounded-full bg-leaf px-2.5 py-0.5 text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-paper">Admin</span>
          </Link>
          <Link href="/" className="text-sm font-medium underline decoration-leaf underline-offset-4 lg:hidden">
            View store
          </Link>
        </div>
        <AdminNav groups={visible.map((group) => ({ label: group.label, links: group.links.map(({ href, label }) => ({ href, label })) }))} />
        <div className="hidden border-t border-line px-5 py-4 text-sm lg:mt-auto lg:block">
          <p className="font-semibold">{user.name}</p>
          <p className="text-xs text-muted">{humanize(user.role)}</p>
          <div className="mt-3 flex items-center gap-4">
            <Link href="/" className="underline decoration-leaf underline-offset-4">
              View store
            </Link>
            <form action={logoutAction}>
              <button className="underline decoration-leaf underline-offset-4">Sign out</button>
            </form>
          </div>
        </div>
      </aside>
      <main id="admin-main" className="min-w-0 px-5 py-8 md:px-8 lg:px-10 lg:py-10">
        <div className="mx-auto max-w-[78rem]">{children}</div>
        {/* Phones and tablets have no sidebar footer, so sign-out lives here. */}
        <form action={logoutAction} className="mt-10 border-t border-line pt-5 text-sm lg:hidden">
          Signed in as {user.name}. <button className="font-semibold underline decoration-leaf underline-offset-4">Sign out</button>
        </form>
      </main>
    </div>
  );
}
