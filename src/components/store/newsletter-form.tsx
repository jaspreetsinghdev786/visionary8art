"use client";

import { useActionState } from "react";
import { subscribeAction } from "@/actions/newsletter";
import { idle } from "@/lib/action";
import { Button } from "@/components/ui/button";

export function NewsletterForm() {
  const [state, action, pending] = useActionState(subscribeAction, idle);

  return (
    <form action={action} className="w-full max-w-md">
      <label htmlFor="newsletter-email" className="label text-paper/80">
        Email address
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="newsletter-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          spellCheck={false}
          className="input"
          aria-describedby="newsletter-status"
        />
        {/* Honeypot: hidden from people and assistive tech, tempting to bots. */}
        <input type="text" name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" className="visually-hidden" />
        <Button type="submit" variant="brass" disabled={pending} className="shrink-0">
          {pending ? "Joining…" : "Subscribe"}
        </Button>
      </div>
      <p id="newsletter-status" role="status" aria-live="polite" className="mt-2 min-h-5 text-sm text-paper/85">
        {state.message}
      </p>
    </form>
  );
}
