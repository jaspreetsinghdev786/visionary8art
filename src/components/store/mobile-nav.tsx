"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Menu, X } from "lucide-react";

type Props = {
  categories: { slug: string; name: string }[];
  links: { href: string; label: string }[];
  signedIn: boolean;
};

/** Slide-in menu built on a native modal dialog: focus containment, Esc and back-gesture come free. */
export function MobileNav({ categories, links, signedIn }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();

  useEffect(() => dialog.current?.close(), [pathname]);

  const item = "block py-2.5 text-lg font-medium";

  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        className="-ml-2 inline-flex size-11 items-center justify-center rounded-sm hover:bg-ink/6"
        aria-label="Open menu"
      >
        <Menu className="size-6" aria-hidden="true" />
      </button>

      <dialog
        ref={dialog}
        aria-label="Menu"
        {...({ closedby: "any" } as object)}
        className="drawer m-0 h-dvh max-h-none w-[min(22rem,88vw)] max-w-none overflow-y-auto bg-paper p-0 text-ink"
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <p className="eyebrow">Menu</p>
          <form method="dialog">
            <button className="inline-flex size-11 items-center justify-center rounded-sm hover:bg-ink/6" aria-label="Close menu" autoFocus>
              <X className="size-5" aria-hidden="true" />
            </button>
          </form>
        </div>

        <nav aria-label="Mobile" className="px-5 py-5">
          <Link href="/shop" className={item}>
            Shop all
          </Link>
          <ul className="mb-4 border-l border-line pl-4">
            {categories.map((category) => (
              <li key={category.slug}>
                <Link href={`/shop?category=${category.slug}`} className="block py-2 text-[0.98rem] text-ink-soft">
                  {category.name}
                </Link>
              </li>
            ))}
          </ul>
          {links.map((link) => (
            <Link key={link.href} href={link.href} className={item}>
              {link.label}
            </Link>
          ))}
          <div className="mt-5 border-t border-line pt-4">
            <Link href={signedIn ? "/account" : "/login"} className={item}>
              {signedIn ? "Your account" : "Sign in"}
            </Link>
            <Link href="/account/wishlist" className={item}>
              Wishlist
            </Link>
            <Link href="/order-tracking" className={item}>
              Track an order
            </Link>
          </div>
        </nav>
      </dialog>
    </div>
  );
}
