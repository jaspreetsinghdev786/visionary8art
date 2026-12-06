"use client";

import { trackOrderAction } from "@/actions/checkout";
import { Button } from "@/components/ui/button";
import { FormMessage, TextField } from "@/components/ui/field";
import { useFormAction } from "@/components/ui/use-form-action";

export function TrackOrderForm() {
  const { state, action, pending, onSubmit } = useFormAction(trackOrderAction);
  return (
    <form action={action} onSubmit={onSubmit} className="space-y-4">
      <TextField label="Order number" name="number" placeholder="V8A-" autoComplete="off" autoCapitalize="characters" spellCheck={false} required />
      <TextField label="Email used for the order" name="email" type="email" autoComplete="email" spellCheck={false} required />
      <Button type="submit" disabled={pending}>
        {pending ? "Looking…" : "Find my order"}
      </Button>
      <FormMessage state={state} />
    </form>
  );
}
