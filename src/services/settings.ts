import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";

/** Store-wide settings. One row, created on first read. Deduplicated per request. */
export const getSettings = cache(async () => {
  const existing = await db.siteSettings.findUnique({ where: { id: "default" } });
  return existing ?? db.siteSettings.create({ data: { id: "default" } });
});

export type Settings = Awaited<ReturnType<typeof getSettings>>;
