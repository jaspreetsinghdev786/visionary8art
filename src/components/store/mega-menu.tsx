"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  categories: { slug: string; name: string; imageUrl: string | null; count: number }[];
  collections: { slug: string; name: string }[];
};

/** "Shop" disclosure: opens on click, hover or keyboard; closes on Esc, outside click and navigation. */
export function MegaMenu({ categories, collections }: Props) {
  const pathname = usePathname();
  // The menu remembers the page it was opened on, so navigating closes it without an effect.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = (next: boolean | ((value: boolean) => boolean)) => setOpenOn((current) => ((typeof next === "function" ? next(current === pathname) : next) ? pathname : null));
  const root = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // True while a mouse is over the menu. Not every browser reports the pointer type on a click, so this is tracked here.
  const hovering = useRef(false);
  // False in the server-rendered page. Until the script runs, CSS opens the menu on hover and focus (see .mega).
  const ready = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        root.current?.querySelector("button")?.focus();
      }
    };
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  const hover = (next: boolean) => {
    hovering.current = next;
    if (closeTimer.current) clearTimeout(closeTimer.current);
    if (next) setOpen(true);
    else closeTimer.current = setTimeout(() => setOpen(false), 160);
  };

  return (
    <div
      ref={root}
      className="mega"
      data-ready={ready || undefined}
      onPointerEnter={(event) => event.pointerType === "mouse" && hover(true)}
      onPointerLeave={(event) => event.pointerType === "mouse" && hover(false)}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        // A mouse has already opened the menu by hovering, so its click must not toggle it shut again.
        onClick={() => setOpen((value) => (hovering.current ? true : !value))}
        className="inline-flex items-center gap-1 rounded-sm px-3 py-2 text-[0.92rem] font-medium text-ink-soft transition-colors hover:bg-ink/6 hover:text-ink aria-expanded:bg-ink/6 aria-expanded:text-ink"
      >
        Shop
        <ChevronDown className={cn("size-4 transition-transform duration-200", open && "rotate-180")} aria-hidden="true" />
      </button>

      <div
        id={panelId}
        data-open={open}
        className="mega-panel absolute inset-x-0 top-full border-b border-line bg-paper shadow-[0_30px_60px_-30px_rgb(23_19_15/0.45)]"
      >
        <div className="container-page grid gap-10 py-9 lg:grid-cols-[1fr_15rem]">
          <ul className="grid grid-cols-4 gap-x-5 gap-y-6 xl:grid-cols-7">
            {categories.map((category) => (
              <li key={category.slug}>
                <Link href={`/shop?category=${category.slug}`} className="group block">
                  <span className="zoom-frame relative block aspect-square rounded-sm">
                    {category.imageUrl ? (
                      // Hidden until the menu opens: low priority so it never competes with the hero image.
                      <Image src={category.imageUrl} alt="" fill sizes="160px" loading="lazy" fetchPriority="low" className="object-cover" />
                    ) : null}
                  </span>
                  <span className="mt-2.5 block text-sm font-semibold group-hover:underline group-hover:decoration-brass group-hover:underline-offset-4">
                    {category.name}
                  </span>
                  <span className="block text-xs text-muted">
                    {category.count} {category.count === 1 ? "piece" : "pieces"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          <div className="border-l border-line pl-8">
            <p className="eyebrow">Collections</p>
            <ul className="mt-3 space-y-2">
              {collections.map((collection) => (
                <li key={collection.slug}>
                  <Link href={`/collections/${collection.slug}`} className="text-[0.95rem] font-medium hover:underline hover:decoration-brass hover:underline-offset-4">
                    {collection.name}
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/shop" className="mt-6 inline-block text-sm font-semibold underline decoration-brass underline-offset-[6px]">
              Shop everything
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Desktop bar links. The current page is marked for screen readers and with an underline, not colour alone. */
export function NavLinks({ links }: { links: { href: string; label: string }[] }) {
  const pathname = usePathname();
  return links.map((link) => {
    const current = pathname === link.href || pathname.startsWith(`${link.href}/`);
    return (
      <Link
        key={link.href}
        href={link.href}
        aria-current={current ? "page" : undefined}
        className="rounded-sm px-3 py-2 text-[0.95rem] font-medium text-ink-soft underline-offset-[10px] transition-colors hover:bg-ink/6 hover:text-ink aria-[current=page]:text-ink aria-[current=page]:underline aria-[current=page]:decoration-leaf aria-[current=page]:decoration-2"
      >
        {link.label}
      </Link>
    );
  });
}
