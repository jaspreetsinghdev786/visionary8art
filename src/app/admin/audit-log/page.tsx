import type { Metadata } from "next";
import { Empty, FilterBar, PageHeader, Pager, Table } from "@/components/admin/ui";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/services/settings";
import { formatDateTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Audit log" };

const PER_PAGE = 50;

type Props = { searchParams: Promise<{ q?: string; page?: string }> };

export default async function AdminAuditLogPage({ searchParams }: Props) {
  await requireAdmin("auditLog");
  const params = await searchParams;
  const q = params.q?.trim().slice(0, 80);
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const where = q
    ? { OR: [{ action: { contains: q, mode: "insensitive" as const } }, { summary: { contains: q, mode: "insensitive" as const } }, { user: { name: { contains: q, mode: "insensitive" as const } } }] }
    : {};

  const [settings, total, entries] = await Promise.all([
    getSettings(),
    db.auditLog.count({ where }),
    db.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PER_PAGE, take: PER_PAGE, include: { user: { select: { name: true } } } }),
  ]);

  return (
    <>
      <PageHeader title="Audit log" description="Who changed what in the admin area. Entries cannot be edited or deleted from here." />
      <FilterBar>
        <div>
          <label htmlFor="q" className="label">
            Search
          </label>
          <input id="q" name="q" type="search" defaultValue={q} placeholder="Action, detail or staff name" className="input w-72" />
        </div>
      </FilterBar>
      {entries.length ? (
        <Table caption="Audit log" head={["When", "Who", "Action", "Detail"]}>
          {entries.map((entry) => (
            <tr key={entry.id}>
              <td className="whitespace-nowrap">{formatDateTime(entry.createdAt, settings.locale)}</td>
              <td>{entry.user?.name ?? "System"}</td>
              <td className="whitespace-nowrap font-mono text-xs">{entry.action}</td>
              <td className="break-words">{entry.summary ?? "–"}</td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty>No entries match.</Empty>
      )}
      <Pager page={page} pages={Math.ceil(total / PER_PAGE)} href={(target) => `/admin/audit-log?${new URLSearchParams({ ...(q ? { q } : {}), page: String(target) })}`} />
    </>
  );
}
