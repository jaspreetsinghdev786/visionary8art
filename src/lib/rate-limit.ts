import "server-only";
import { headers } from "next/headers";
import { db } from "@/lib/db";

export async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

/**
 * Fixed-window limiter backed by Postgres, so the count is shared by every server instance.
 * Returns true when the caller is still within the limit.
 */
export async function rateLimit(scope: string, limit: number, windowSeconds: number, identity?: string) {
  const key = `${scope}:${identity ?? (await clientIp())}`;
  const resetAt = new Date(Date.now() + windowSeconds * 1000);
  const rows = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("key", "count", "resetAt") VALUES (${key}, 1, ${resetAt})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."resetAt" < now() THEN 1 ELSE "RateLimit"."count" + 1 END,
      "resetAt" = CASE WHEN "RateLimit"."resetAt" < now() THEN ${resetAt} ELSE "RateLimit"."resetAt" END
    RETURNING "count"`;
  return rows[0].count <= limit;
}
