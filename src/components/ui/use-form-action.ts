"use client";

import { useActionState, useTransition, type FormEvent } from "react";
import { idle, type ActionState } from "@/lib/action";

/**
 * useActionState for forms that must keep what the visitor typed.
 *
 * React clears an uncontrolled form once its action finishes, which throws away the
 * visitor's input when the server answers with a validation error. Submitting through
 * `onSubmit` avoids that reset. `action` is still returned for the form's `action`
 * attribute, so the form also works before JavaScript has loaded.
 */
export function useFormAction(serverAction: (state: ActionState, formData: FormData) => Promise<ActionState>) {
  const [state, action, pending] = useActionState(serverAction, idle);
  const [transitioning, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Passing the submitter keeps the name/value of the button that was pressed.
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const data = new FormData(event.currentTarget, submitter);
    startTransition(() => action(data));
  }

  return { state, action, pending: pending || transitioning, onSubmit };
}
