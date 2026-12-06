"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Group = { label: string; links: { href: string; label: string }[] };

/**
 * Admin menu. A "Menu" disclosure on phones and tablets, always open in the desktop
 * sidebar (see .fold-lg). The current section is marked for screen readers and filled olive.
 */
export function AdminNav({ groups }: { groups: Group[] }) {
  const pathname = usePathname();
  const isCurrent = (href: string) => pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`));
  const current = groups.flatMap((group) => group.links).find((link) => isCurrent(link.href));

  return (
    // Keyed by path so the phone menu closes after a link is chosen.
    <details key={pathname} className="fold-lg group border-t border-line lg:border-0">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-5 text-sm font-semibold [&::-webkit-details-marker]:hidden">
        <span>
          Menu{current ? <span className="font-normal text-muted">: {current.label}</span> : null}
        </span>
        <span aria-hidden="true" className="text-lg leading-none transition-transform group-open:rotate-45">
          +
        </span>
      </summary>
      <nav aria-label="Admin" className="space-y-5 px-3 pb-5 lg:pt-2">
        {groups.map((group) => (
          <div key={group.label}>
            <p className="px-3 text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-muted">{group.label}</p>
            <ul className="mt-1.5 space-y-0.5">
              {group.links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={isCurrent(link.href) ? "page" : undefined}
                    className="flex min-h-10 items-center rounded-sm px-3 text-sm text-ink-soft transition-colors hover:bg-ink/6 hover:text-ink aria-[current=page]:bg-leaf aria-[current=page]:font-semibold aria-[current=page]:text-paper"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </details>
  );
}
