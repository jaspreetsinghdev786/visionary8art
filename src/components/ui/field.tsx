import { cn } from "@/lib/utils";

type FieldProps = {
  label: string;
  name: string;
  hint?: string;
  errors?: string[];
  className?: string;
  children?: React.ReactNode;
};

/** Label stacked above its control, with hint and error wired through aria-describedby. */
export function Field({ label, name, hint, errors, className, required, children }: FieldProps & { required?: boolean }) {
  return (
    <div className={className}>
      <label htmlFor={name} className="label">
        {label}
        {required ? (
          <span aria-hidden="true" className="text-danger">
            {" "}
            *
          </span>
        ) : null}
      </label>
      {children}
      {hint ? (
        <p id={`${name}-hint`} className="hint">
          {hint}
        </p>
      ) : null}
      {errors?.length ? (
        <p id={`${name}-error`} className="field-error" role="alert">
          {errors[0]}
        </p>
      ) : null}
    </div>
  );
}

function describedBy(name: string, hint?: string, errors?: string[]) {
  const ids = [hint ? `${name}-hint` : null, errors?.length ? `${name}-error` : null].filter(Boolean);
  return ids.length ? ids.join(" ") : undefined;
}

type ControlProps = { label: string; name: string; hint?: string; errors?: string[]; wrapperClassName?: string };

export function TextField({ label, name, hint, errors, wrapperClassName, className, ...props }: ControlProps & React.ComponentProps<"input">) {
  return (
    <Field label={label} name={name} hint={hint} errors={errors} className={wrapperClassName} required={props.required}>
      <input
        id={name}
        name={name}
        className={cn("input", className)}
        aria-invalid={errors?.length ? true : undefined}
        aria-describedby={describedBy(name, hint, errors)}
        {...props}
      />
    </Field>
  );
}

export function TextAreaField({ label, name, hint, errors, wrapperClassName, className, ...props }: ControlProps & React.ComponentProps<"textarea">) {
  return (
    <Field label={label} name={name} hint={hint} errors={errors} className={wrapperClassName} required={props.required}>
      <textarea
        id={name}
        name={name}
        className={cn("input", className)}
        aria-invalid={errors?.length ? true : undefined}
        aria-describedby={describedBy(name, hint, errors)}
        {...props}
      />
    </Field>
  );
}

export function SelectField({ label, name, hint, errors, wrapperClassName, className, children, ...props }: ControlProps & React.ComponentProps<"select">) {
  return (
    <Field label={label} name={name} hint={hint} errors={errors} className={wrapperClassName} required={props.required}>
      <select
        id={name}
        name={name}
        className={cn("input", className)}
        aria-invalid={errors?.length ? true : undefined}
        aria-describedby={describedBy(name, hint, errors)}
        {...props}
      >
        {children}
      </select>
    </Field>
  );
}

export function CheckboxField({ label, name, hint, className, ...props }: { label: string; name: string; hint?: string } & React.ComponentProps<"input">) {
  return (
    <div className={className}>
      <div className="flex items-start gap-2.5">
        <input type="checkbox" id={name} name={name} className="mt-0.5 shrink-0" aria-describedby={hint ? `${name}-hint` : undefined} {...props} />
        <label htmlFor={name} className="text-sm font-medium text-ink-soft">
          {label}
        </label>
      </div>
      {hint ? (
        <p id={`${name}-hint`} className="hint pl-7">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** Announces the result of a form submission to everyone, including screen readers. */
export function FormMessage({ state }: { state: { ok: boolean; message?: string } }) {
  if (!state.message) return <p role="status" aria-live="polite" className="visually-hidden" />;
  return (
    <p
      role="status"
      aria-live="polite"
      className={cn(
        "rounded-sm border px-3 py-2 text-sm font-medium",
        state.ok ? "border-success/30 bg-success/8 text-success" : "border-danger/30 bg-danger/8 text-danger",
      )}
    >
      {state.message}
    </p>
  );
}
