import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Formats an integer minor-unit amount (cents) as currency. */
export function formatMoney(amount: number, currency: string, locale = "en-CA") {
  // Whole amounts read cleaner without ".00"; amounts with cents keep both digits.
  return new Intl.NumberFormat(locale, { style: "currency", currency, trailingZeroDisplay: "stripIfInteger" }).format(amount / 100);
}

/** Parses a user-typed decimal ("49.99") into minor units. Returns null when blank or invalid. */
export function parseMoney(input: FormDataEntryValue | null | undefined): number | null {
  if (typeof input !== "string" || input.trim() === "") return null;
  const value = Number(input.replace(/,/g, ""));
  if (!Number.isFinite(value) || value < 0) return null;
  return Math.round(value * 100);
}

export function moneyInput(amount: number | null | undefined) {
  return amount == null ? "" : (amount / 100).toFixed(2);
}

export function slugify(input: string) {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function formatDate(date: Date | string | null | undefined, locale = "en-CA") {
  if (!date) return "";
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(date));
}

export function formatDateTime(date: Date | string | null | undefined, locale = "en-CA") {
  if (!date) return "";
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(date));
}

/** "CUSTOMIZATION_IN_PROGRESS" -> "Customization in progress" */
export function humanize(value: string) {
  const text = value.replace(/_/g, " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function siteUrl(path = "") {
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  return `${base}${path}`;
}
