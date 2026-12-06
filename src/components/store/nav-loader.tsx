"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";

/** The logo being "written" left to right, with a moving line under it. */
export function LogoLoader() {
  return (
    <div className="text-center">
      <Image src="/brand/logo.png" alt="" width={900} height={305} className="logo-write mx-auto h-20 w-auto md:h-24" />
      <span className="loader-line mx-auto mt-5 block h-px w-40 overflow-hidden bg-line" aria-hidden="true" />
      <span className="visually-hidden">Loading</span>
    </div>
  );
}

/**
 * Covers the page with the logo loader while a link to another page is loading.
 * The cover fades in only after a short delay (see .page-loader), so on a fast
 * connection the new page arrives first and nothing is shown.
 */
export function NavLoader() {
  const pathname = usePathname();
  // The page the visitor was on when they clicked. The cover shows until the path changes.
  const [leaving, setLeaving] = useState<string | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function onClick(event: MouseEvent) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as Element).closest("a");
      if (!anchor || anchor.target || anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href, location.href);
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      setLeaving(location.pathname);
      // Never leave the cover up if the navigation is cancelled or fails.
      clearTimeout(timer);
      timer = setTimeout(() => setLeaving(null), 20_000);
    }
    // Capture phase: the router cancels the click before it bubbles this far.
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      clearTimeout(timer);
    };
  }, []);

  if (leaving !== pathname) return null;
  return (
    <div role="status" className="page-loader fixed inset-0 z-50 grid place-items-center bg-paper px-6">
      <LogoLoader />
    </div>
  );
}
