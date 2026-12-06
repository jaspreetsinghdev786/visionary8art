"use client";

import { Button, ButtonLink } from "@/components/ui/button";

/** Shown when a page throws. The error itself is logged on the server, never shown to the visitor. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="container-page flex min-h-dvh flex-col items-center justify-center py-24 text-center">
      <p className="eyebrow">Something went wrong</p>
      <h1 className="mt-3 text-4xl md:text-5xl">We could not load this page</h1>
      <p className="mt-4 max-w-md text-ink-soft">Nothing was charged or changed. Try again, and if it keeps happening, contact us and quote the reference below.</p>
      {error.digest ? <p className="mt-3 font-mono text-xs text-muted">Reference: {error.digest}</p> : null}
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button onClick={reset}>Try again</Button>
        <ButtonLink href="/" variant="outline">
          Home
        </ButtonLink>
      </div>
    </main>
  );
}
