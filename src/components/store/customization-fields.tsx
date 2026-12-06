"use client";

import { useState } from "react";
import { isOptionType, type PricingField, type Selection } from "@/lib/pricing";
import { cn, formatMoney } from "@/lib/utils";

type Props = {
  fields: PricingField[];
  value: Record<string, Selection>;
  onChange: (next: Record<string, Selection>) => void;
  errors: Record<string, string>;
  currency: string;
  locale: string;
  /** Prefix for element ids, so two forms on one page never collide. */
  idPrefix: string;
};

/** Renders the personalisation fields an admin configured for a product. */
export function CustomizationFields({ fields, value, onChange, errors, currency, locale, idPrefix }: Props) {
  const [uploading, setUploading] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<Record<string, string>>({});

  const set = (fieldId: string, patch: Partial<Selection>) => onChange({ ...value, [fieldId]: { ...value[fieldId], fieldId, ...patch } });
  const extra = (amount: number) => (amount > 0 ? ` (+${formatMoney(amount, currency, locale)})` : amount < 0 ? ` (${formatMoney(amount, currency, locale)})` : "");

  async function upload(fieldId: string, file: File | undefined) {
    if (!file) return;
    setUploading(fieldId);
    setUploadError((current) => ({ ...current, [fieldId]: "" }));
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/uploads", { method: "POST", body });
      const result = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !result.url) throw new Error(result.error ?? "Upload failed.");
      set(fieldId, { fileUrl: result.url, value: file.name.slice(0, 120) });
    } catch (error) {
      setUploadError((current) => ({ ...current, [fieldId]: error instanceof Error ? error.message : "Upload failed." }));
    } finally {
      setUploading(null);
    }
  }

  return (
    <div className="space-y-5">
      {fields.map((field) => {
        const id = `${idPrefix}-${field.id}`;
        const selection = value[field.id];
        const error = errors[field.id] || uploadError[field.id];
        const describedBy = [field.helpText ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;
        const required = field.isRequired ? (
          <span aria-hidden="true" className="text-danger">
            {" "}
            *
          </span>
        ) : null;
        const footer = (
          <>
            {field.helpText ? (
              <p id={`${id}-hint`} className="hint">
                {field.helpText}
              </p>
            ) : null}
            {error ? (
              <p id={`${id}-error`} className="field-error" role="alert">
                {error}
              </p>
            ) : null}
          </>
        );

        if (isOptionType(field.type)) {
          const swatches = field.type === "COLOR" && field.options.some((option) => option.swatch);
          if (swatches || field.options.length <= 5) {
            return (
              <fieldset key={field.id} aria-describedby={describedBy} data-field={field.id}>
                <legend className="label">
                  {field.label}
                  {required}
                  {selection?.optionId ? <span className="font-normal text-muted">: {field.options.find((option) => option.id === selection.optionId)?.label}</span> : null}
                </legend>
                <div className="flex flex-wrap gap-2">
                  {field.options.map((option) => {
                    const checked = selection?.optionId === option.id;
                    return (
                      <label
                        key={option.id}
                        className={cn(
                          "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-sm border px-3.5 text-sm font-medium transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink",
                          checked ? "border-ink bg-ink text-paper" : "border-[#8c8171] bg-card hover:border-ink",
                        )}
                      >
                        <input
                          type="radio"
                          name={id}
                          value={option.id}
                          checked={checked}
                          onChange={() => set(field.id, { optionId: option.id })}
                          className="visually-hidden"
                        />
                        {option.swatch ? <span aria-hidden="true" className="size-4 rounded-full ring-1 ring-black/20" style={{ background: option.swatch }} /> : null}
                        {option.label}
                        {extra(option.priceDelta)}
                      </label>
                    );
                  })}
                </div>
                {footer}
              </fieldset>
            );
          }
          return (
            <div key={field.id} data-field={field.id}>
              <label htmlFor={id} className="label">
                {field.label}
                {required}
              </label>
              <select
                id={id}
                className="input"
                value={selection?.optionId ?? ""}
                onChange={(event) => set(field.id, { optionId: event.target.value || undefined })}
                aria-invalid={error ? true : undefined}
                aria-describedby={describedBy}
              >
                <option value="">Choose…</option>
                {field.options.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                    {extra(option.priceDelta)}
                  </option>
                ))}
              </select>
              {footer}
            </div>
          );
        }

        if (field.type === "CHECKBOX") {
          return (
            <div key={field.id} data-field={field.id}>
              <div className="flex items-start gap-2.5">
                <input
                  id={id}
                  type="checkbox"
                  className="mt-0.5 shrink-0"
                  checked={selection?.value === "true"}
                  onChange={(event) => set(field.id, { value: event.target.checked ? "true" : undefined })}
                  aria-describedby={describedBy}
                />
                <label htmlFor={id} className="text-sm font-medium text-ink-soft">
                  {field.label}
                  {extra(field.priceDelta)}
                  {required}
                </label>
              </div>
              {footer}
            </div>
          );
        }

        if (field.type === "FILE") {
          return (
            <div key={field.id} data-field={field.id}>
              <label htmlFor={id} className="label">
                {field.label}
                {extra(field.priceDelta)}
                {required}
              </label>
              <input
                id={id}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="input file:mr-3 file:rounded-sm file:border-0 file:bg-ink file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-paper"
                onChange={(event) => upload(field.id, event.target.files?.[0])}
                aria-invalid={error ? true : undefined}
                aria-describedby={describedBy}
              />
              <p className="hint" role="status" aria-live="polite">
                {uploading === field.id ? "Uploading…" : selection?.fileUrl ? `Attached: ${selection.value ?? "file"}` : "JPG, PNG or WebP, up to 8 MB."}
              </p>
              {footer}
            </div>
          );
        }

        const long = field.type === "TEXTAREA";
        const text = selection?.value ?? "";
        const shared = {
          id,
          className: "input",
          value: text,
          maxLength: field.maxLength ?? (long ? 500 : 120),
          "aria-invalid": error ? (true as const) : undefined,
          "aria-describedby": describedBy,
          onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(field.id, { value: event.target.value }),
        };
        return (
          <div key={field.id} data-field={field.id}>
            <div className="flex items-baseline justify-between gap-3">
              <label htmlFor={id} className="label">
                {field.label}
                {extra(field.priceDelta)}
                {required}
              </label>
              {field.maxLength ? (
                <span className="text-xs tabular-nums text-muted" aria-hidden="true">
                  {text.length}/{field.maxLength}
                </span>
              ) : null}
            </div>
            {long ? <textarea {...shared} rows={3} /> : <input type="text" autoComplete="off" {...shared} />}
            {footer}
          </div>
        );
      })}
    </div>
  );
}
