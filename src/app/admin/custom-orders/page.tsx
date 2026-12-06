import type { Metadata } from "next";
import Link from "next/link";
import { Empty, FilterBar, PageHeader, Table } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/services/settings";
import { formatDate, formatMoney, humanize } from "@/lib/utils";

export const metadata: Metadata = { title: "Custom orders" };

const STATUSES = ["SUBMITTED", "IN_REVIEW", "QUOTED", "APPROVED", "PAID", "IN_PRODUCTION", "COMPLETED", "REJECTED", "CANCELLED"] as const;
const tone = { SUBMITTED: "warn", IN_REVIEW: "warn", QUOTED: "brass", APPROVED: "success", REJECTED: "danger", PAID: "success", IN_PRODUCTION: "paper", COMPLETED: "success", CANCELLED: "danger" } as const;

type Props = { searchParams: Promise<{ status?: string; q?: string }> };

export default async function AdminCustomOrdersPage({ searchParams }: Props) {
  await requireAdmin("customOrders");
  const params = await searchParams;
  const status = STATUSES.find((candidate) => candidate === params.status);
  const q = params.q?.trim().slice(0, 80);

  const [settings, requests] = await Promise.all([
    getSettings(),
    db.customOrderRequest.findMany({
      where: {
        ...(status ? { status } : params.status === "all" ? {} : { status: { in: ["SUBMITTED", "IN_REVIEW", "QUOTED", "APPROVED", "PAID", "IN_PRODUCTION"] } }),
        ...(q ? { OR: [{ reference: { contains: q, mode: "insensitive" } }, { name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }] } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: { id: true, reference: true, name: true, email: true, status: true, description: true, quoteAmount: true, neededBy: true, createdAt: true, _count: { select: { messages: true } } },
    }),
  ]);

  return (
    <>
      <PageHeader title="Custom orders" description="Requests for made-to-order pieces. Review, quote, and follow them through production." />
      <FilterBar>
        <div>
          <label htmlFor="q" className="label">
            Search
          </label>
          <input id="q" name="q" type="search" defaultValue={q} placeholder="Reference, name or email" className="input w-64" />
        </div>
        <div>
          <label htmlFor="status" className="label">
            Status
          </label>
          <select id="status" name="status" defaultValue={params.status ?? ""} className="input">
            <option value="">Open requests</option>
            <option value="all">All</option>
            {STATUSES.map((value) => (
              <option key={value} value={value}>
                {humanize(value)}
              </option>
            ))}
          </select>
        </div>
      </FilterBar>

      {requests.length ? (
        <Table caption="Custom order requests" head={["Request", "Customer", "Brief", "Needed by", "Quote", "Status"]}>
          {requests.map((request) => (
            <tr key={request.id}>
              <td className="whitespace-nowrap">
                <Link href={`/admin/custom-orders/${request.id}`} className="font-semibold underline underline-offset-4">
                  {request.reference}
                </Link>
                <span className="block text-xs text-muted">{formatDate(request.createdAt, settings.locale)}</span>
              </td>
              <td>
                {request.name}
                <span className="block text-xs text-muted">{request.email}</span>
              </td>
              <td className="max-w-xs">
                <span className="line-clamp-2">{request.description}</span>
                {request._count.messages ? <span className="text-xs text-muted">{request._count.messages} message{request._count.messages === 1 ? "" : "s"}</span> : null}
              </td>
              <td className="whitespace-nowrap">{request.neededBy ? formatDate(request.neededBy, settings.locale) : "–"}</td>
              <td className="whitespace-nowrap tabular-nums">{request.quoteAmount != null ? formatMoney(request.quoteAmount, settings.currency, settings.locale) : "–"}</td>
              <td>
                <Badge tone={tone[request.status]}>{humanize(request.status)}</Badge>
              </td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty>No requests match.</Empty>
      )}
    </>
  );
}
