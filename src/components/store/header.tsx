import Image from "next/image";
import Link from "next/link";
import { Heart, Search, ShoppingBag, User } from "lucide-react";
import { MegaMenu, NavLinks } from "@/components/store/mega-menu";
import { MobileNav } from "@/components/store/mobile-nav";
import { getUser, isStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { getCartCount } from "@/services/cart";
import { getCategories, getCollections } from "@/services/catalog";
import { getSettings } from "@/services/settings";

export const primaryLinks = [
  { href: "/collections", label: "Collections" },
  { href: "/customized", label: "Personalise" },
];

/** Shown in the phone menu and the footer, not in the desktop bar. */
const moreLinks = [
  { href: "/custom-order", label: "Request a custom order" },
  { href: "/premium", label: "Premium collection" },
  { href: "/quality", label: "Quality & craftsmanship" },
];

const iconLink = "relative inline-flex size-11 items-center justify-center rounded-sm text-ink transition-colors hover:bg-ink/6";

export async function Header() {
  const [settings, categories, collections, cartCount, user, announcement] = await Promise.all([
    getSettings(),
    getCategories(),
    getCollections(),
    getCartCount(),
    getUser(),
    db.banner.findFirst({ where: { placement: "ANNOUNCEMENT", isActive: true }, orderBy: { sortOrder: "asc" } }),
  ]);

  return (
    <>
      <a href="#main" className="visually-hidden focus:not-[.x]:static focus:m-2 focus:inline-block focus:bg-ink focus:px-4 focus:py-2 focus:text-paper focus:[clip-path:none] focus:[height:auto] focus:[width:auto]">
        Skip to content
      </a>

      {announcement ? (
        <div className="bg-ink px-4 py-2 text-center text-[0.8rem] font-medium tracking-wide text-paper">
          {announcement.ctaHref ? (
            <Link href={announcement.ctaHref} className="underline-offset-4 hover:underline">
              {announcement.title}
            </Link>
          ) : (
            announcement.title
          )}
        </div>
      ) : null}

      {/* Displacement map for the liquid-glass bar. Referenced from CSS on desktop only. */}
      <svg aria-hidden="true" width="0" height="0" className="absolute">
        <filter id="liquid-glass" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.006 0.012" numOctaves="2" seed="8" result="noise" />
          <feGaussianBlur in="noise" stdDeviation="2.5" result="soft" />
          <feDisplacementMap in="SourceGraphic" in2="soft" scale="34" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>

      <div className="site-header">
        <header className="glass">
          <div className="container-page relative z-10 flex h-[var(--header-height)] items-center gap-3">
            <MobileNav categories={categories.map(({ slug, name }) => ({ slug, name }))} links={[...primaryLinks, ...moreLinks]} signedIn={Boolean(user)} />

            <Link href="/" aria-label={`${settings.storeName} home`} className="shrink-0">
              <Image src="/brand/logo.png" alt={settings.storeName} width={900} height={305} preload className="h-9 w-auto md:h-11" />
            </Link>

            <nav aria-label="Main" className="ml-6 hidden flex-1 items-center gap-1 lg:flex">
              <MegaMenu
                categories={categories.map(({ slug, name, imageUrl, _count }) => ({ slug, name, imageUrl, count: _count.products }))}
                collections={collections.map(({ slug, name }) => ({ slug, name }))}
              />
              <NavLinks links={primaryLinks} />
            </nav>

            <div className="ml-auto flex items-center">
              <Link href="/shop#search" className={iconLink} aria-label="Search products">
                <Search className="size-5" aria-hidden="true" />
              </Link>
              <Link href="/account/wishlist" className={`${iconLink} max-lg:hidden`} aria-label="Wishlist">
                <Heart className="size-5" aria-hidden="true" />
              </Link>
              <Link href={user ? (isStaff(user.role) ? "/admin" : "/account") : "/login"} className={`${iconLink} max-lg:hidden`} aria-label={user ? "Your account" : "Sign in"}>
                <User className="size-5" aria-hidden="true" />
              </Link>
              <Link href="/cart" className={iconLink} aria-label={`Cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}`}>
                <ShoppingBag className="size-5" aria-hidden="true" />
                {cartCount > 0 ? (
                  <span aria-hidden="true" className="absolute right-1 top-1 grid min-w-[1.15rem] place-items-center rounded-full bg-brass px-1 text-[0.65rem] font-bold leading-[1.15rem] text-white">
                    {cartCount}
                  </span>
                ) : null}
              </Link>
            </div>
          </div>
        </header>
      </div>
    </>
  );
}
