import "server-only";
import { parseMoney } from "@/lib/utils";

/** Postgres unique-constraint failure reported by Prisma. */
export function isUniqueViolation(error: unknown) {
  return typeof error === "object" && error !== null && (error as { code?: string }).code === "P2002";
}

/** Uploaded files under one field name, ignoring the empty entry a blank file input sends. */
export function uploadedFiles(formData: FormData, name: string) {
  return formData.getAll(name).filter((value): value is File => value instanceof File && value.size > 0);
}

type Errors = Record<string, string[]>;

/** Money field: blank is null; anything else must be a non-negative amount. */
export function moneyField(formData: FormData, name: string, errors: Errors) {
  const raw = formData.get(name);
  if (typeof raw !== "string" || raw.trim() === "") return null;
  const value = parseMoney(raw);
  if (value == null) errors[name] = ["Enter an amount such as 49.99."];
  return value;
}

/** Price adjustment: like moneyField, but may be negative. Blank is 0. */
export function deltaField(formData: FormData, name: string, errors: Errors) {
  const raw = formData.get(name);
  if (typeof raw !== "string" || raw.trim() === "") return 0;
  const trimmed = raw.trim();
  const value = parseMoney(trimmed.replace(/^[-+]/, ""));
  if (value == null) {
    errors[name] = ["Enter an amount such as 5.00 or -5.00."];
    return 0;
  }
  return trimmed.startsWith("-") ? -value : value;
}

/** Whole-number field: blank is null; anything else must be an integer in range. */
export function intField(formData: FormData, name: string, errors: Errors, min = 0, max = 1_000_000) {
  const raw = formData.get(name);
  if (typeof raw !== "string" || raw.trim() === "") return null;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    errors[name] = [`Enter a whole number from ${min} to ${max}.`];
    return null;
  }
  return value;
}

/** Date field from <input type="date">: blank is null. */
export function dateField(formData: FormData, name: string, errors: Errors) {
  const raw = formData.get(name);
  if (typeof raw !== "string" || raw.trim() === "") return null;
  const value = new Date(raw);
  if (Number.isNaN(value.getTime())) {
    errors[name] = ["Enter a valid date."];
    return null;
  }
  return value;
}

/** Value for <input type="date">. */
export function dateInput(date: Date | null | undefined) {
  return date ? date.toISOString().slice(0, 10) : "";
}

/** Links typed by staff: only site paths and https URLs are stored. */
/** Quotes a CSV cell, and defuses values a spreadsheet would run as a formula. */
export function csvCell(value: string | number | null | undefined) {
  let text = value == null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

/** A CSV download. The BOM makes Excel read the file as UTF-8. */
export function csvResponse(name: string, rows: (string | number | null | undefined)[][]) {
  return new Response(`﻿${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

export function safeHref(value: string | null) {
  if (!value) return null;
  return /^\/(?!\/)/.test(value) || /^https:\/\//i.test(value) ? value : null;
}
