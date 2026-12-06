import type { Metadata } from "next";
import Link from "next/link";
import { logoutAction } from "@/actions/auth";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: { default: "Your account", template: "%s | Your account" }, robots: { index: false } };

const links = [
  { href: "/account", label: "Overview" },
  { href: "/account/orders", label: "Orders" },
  { href: "/account/preorders", label: "Pre-orders" },
  { href: "/account/requests", label: "Custom requests" },
  { href: "/account/wishlist", label: "Wishlist" },
  { href: "/account/addresses", label: "Addresses" },
  { href: "/account/profile", label: "Profile & password" },
];

/** Every page under /account requires a signed-in user. Each page also loads only that user's rows. */
export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/account");

  return (
    <div className="container-page grid gap-10 py-10 lg:grid-cols-[14rem_1fr] lg:py-14">
      <aside>
        <p className="eyebrow">Signed in as</p>
        <p className="mt-1 font-semibold">{user.name}</p>
        <p className="break-all text-sm text-muted">{user.email}</p>
        <nav aria-label="Account" className="mt-6">
          <ul className="flex gap-1 overflow-x-auto lg:flex-col">
            {links.map((link) => (
              <li key={link.href} className="shrink-0">
                <Link href={link.href} className="block rounded-sm px-3 py-2 text-[0.95rem] font-medium text-ink-soft hover:bg-ink/6 hover:text-ink">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <form action={logoutAction} className="mt-4">
          <button className="rounded-sm px-3 py-2 text-[0.95rem] font-medium text-muted underline underline-offset-4 hover:text-ink">Sign out</button>
        </form>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
