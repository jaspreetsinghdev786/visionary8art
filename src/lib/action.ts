import type { z } from "zod";

/** Shape returned by every server action that backs a form. */
export type ActionState = {
  ok: boolean;
  message?: string;
  errors?: Record<string, string[]>;
};

export const idle: ActionState = { ok: false };

export function fail(message: string, errors?: Record<string, string[]>): ActionState {
  return { ok: false, message, errors };
}

export function done(message?: string): ActionState {
  return { ok: true, message };
}

/** Validates FormData against a zod schema. Empty strings become undefined so optional fields work. */
export function parseForm<T extends z.ZodType>(schema: T, formData: FormData) {
  const raw: Record<string, unknown> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value !== "string") continue;
    raw[key] = value.trim() === "" ? undefined : value.trim();
  }
  const result = schema.safeParse(raw);
  if (result.success) return { data: result.data as z.infer<T>, error: null };
  const errors: Record<string, string[]> = {};
  for (const issue of result.error.issues) {
    const field = String(issue.path[0] ?? "form");
    (errors[field] ??= []).push(issue.message);
  }
  return { data: null, error: fail("Please check the highlighted fields.", errors) };
}

export function checkbox(formData: FormData, name: string) {
  const value = formData.get(name);
  return value === "on" || value === "true";
}

export function optionalInt(formData: FormData, name: string) {
  const value = formData.get(name);
  if (typeof value !== "string" || value.trim() === "") return null;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : null;
}

export function optionalDate(formData: FormData, name: string) {
  const value = formData.get(name);
  if (typeof value !== "string" || value.trim() === "") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function text(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}
