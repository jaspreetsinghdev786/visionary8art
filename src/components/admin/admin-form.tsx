"use client";

import { useEffect, useRef } from "react";
import type { VariantProps } from "class-variance-authority";
import type { ActionState } from "@/lib/action";
import { Button, type buttonStyles } from "@/components/ui/button";
import { useFormAction } from "@/components/ui/use-form-action";
import { cn } from "@/lib/utils";

type Props = {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  children?: React.ReactNode;
  submitLabel?: string;
  pendingLabel?: string;
  className?: string;
  /** Clear the fields after a successful save. For "add another" forms. */
  resetOnSuccess?: boolean;
} & VariantProps<typeof buttonStyles>;

/**
 * Wraps server-rendered fields in a form bound to a server action.
 * The fields stay server components; this adds the pending state, the result
 * message and a list of field errors, and keeps typed values after an error.
 */
export function AdminForm({ action, children, submitLabel = "Save", pendingLabel = "Saving…", className, resetOnSuccess, variant, size }: Props) {
  const { state, action: formAction, pending, onSubmit } = useFormAction(action);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok && resetOnSuccess) form.current?.reset();
  }, [state, resetOnSuccess]);

  const errors = state.errors ? Object.entries(state.errors) : [];

  return (
    <form ref={form} action={formAction} onSubmit={onSubmit} className={cn("space-y-4", className)}>
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant={variant} size={size} disabled={pending}>
          {pending ? pendingLabel : submitLabel}
        </Button>
        <p role="status" aria-live="polite" className={cn("text-sm font-medium", state.ok ? "text-success" : "text-danger")}>
          {state.message}
        </p>
      </div>
      {errors.length ? (
        <ul className="list-disc space-y-1 pl-5 text-sm text-danger">
          {errors.map(([field, messages]) => (
            <li key={field}>
              <strong className="font-semibold">{field}</strong>: {messages[0]}
            </li>
          ))}
        </ul>
      ) : null}
    </form>
  );
}
