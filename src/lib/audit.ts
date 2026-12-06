import "server-only";
import { db } from "@/lib/db";

type AuditEntry = {
  userId: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  summary?: string;
  metadata?: Record<string, unknown>;
};

/** Records an admin action. A failed write is logged and never blocks the action itself. */
export async function audit(entry: AuditEntry) {
  try {
    await db.auditLog.create({
      data: {
        userId: entry.userId,
        action: entry.action,
        entity: entry.entity,
        entityId: entry.entityId ?? null,
        summary: entry.summary,
        metadata: entry.metadata as object | undefined,
      },
    });
  } catch (error) {
    console.error("[audit] failed to record", entry.action, entry.entity, error);
  }
}
