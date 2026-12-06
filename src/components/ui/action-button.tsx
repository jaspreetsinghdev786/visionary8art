"use client";

import { useActionState } from "react";
import type { VariantProps } from "class-variance-authority";
import { idle, type ActionState } from "@/lib/action";
import { Button, type buttonStyles } from "@/components/ui/button";

type Props = {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  label: string;
  pendingLabel?: string;
  className?: string;
  /** Hidden fields sent with the action. */
  fields?: Record<string, string>;
} & VariantProps<typeof buttonStyles>;

/** A one-button form for a server action, with its result announced next to it. */
export function ActionButton({ action, label, pendingLabel, variant, size, className, fields }: Props) {
  const [state, formAction, pending] = useActionState(action, idle);
  return (
    <form action={formAction} className="inline-flex flex-col items-start gap-1.5">
      {fields ? Object.entries(fields).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />) : null}
      <Button type="submit" variant={variant} size={size} className={className} disabled={pending}>
        {pending ? (pendingLabel ?? "Working…") : label}
      </Button>
      <span role="status" aria-live="polite" className={`text-sm font-medium ${state.ok ? "text-success" : "text-danger"}`}>
        {state.message}
      </span>
    </form>
  );
}
