"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Field } from "@/components/ui/field";
import { cn } from "@/lib/utils";

type Props = { label: string; name: string; hint?: string; errors?: string[]; wrapperClassName?: string } & Omit<React.ComponentProps<"input">, "type">;

/** Password input with an eye button that shows or hides what was typed. */
export function PasswordField({ label, name, hint, errors, wrapperClassName, className, ...props }: Props) {
  const [shown, setShown] = useState(false);
  const described = [hint ? `${name}-hint` : null, errors?.length ? `${name}-error` : null].filter(Boolean).join(" ") || undefined;

  return (
    <Field label={label} name={name} hint={hint} errors={errors} className={wrapperClassName} required={props.required}>
      <div className="relative">
        <input
          id={name}
          name={name}
          type={shown ? "text" : "password"}
          className={cn("input pr-13", className)}
          aria-invalid={errors?.length ? true : undefined}
          aria-describedby={described}
          // Shown passwords must not be corrected, capitalised or spell-checked.
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          {...props}
        />
        <button
          type="button"
          aria-pressed={shown}
          aria-label="Show password"
          onClick={() => setShown((value) => !value)}
          className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-md text-muted transition-colors hover:text-ink"
        >
          {shown ? <EyeOff className="size-5" aria-hidden="true" /> : <Eye className="size-5" aria-hidden="true" />}
        </button>
      </div>
    </Field>
  );
}
