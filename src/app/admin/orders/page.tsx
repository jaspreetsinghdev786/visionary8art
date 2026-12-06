import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Empty, FilterBar, PageHeader, Pager, Table } from "@/components/admin/ui";
import { paymentTone, statusTone } from "@/components/store/order-view";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { orderWhere, type OrderFilters } from "@/lib/order-filters";
import { getSettings } from "@/services/settings";
import { formatDateTime, formatMoney, humanize } from "@/lib/utils";

export const metadata: Metadata = { title: "Orders" };

const PER_PAGE = 25;
const STATUSES = ["PENDING", "CONFIRMED", "PROCESSING", "CUSTOMIZATION_IN_PROGRESS", "READY_TO_SHIP", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"];
const PAYMENTS = ["UNPAID", "PENDING", "PARTIALLY_PAID", "PAID", "FAILED", "CANCELLED", "REFUNDED"];

type Props = { searchParams: Promise<OrderFilters & { page?: string }> };

export default async function AdminOrdersPage({ searchParams }: Props) {
  await requireAdmin("orders");
  const params = await searchParams;
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const where = orderWhere(params);

  const [settings, total, orders] = await Promise.all([
    getSettings(),
    db.order.count({ where }),
    db.order.findMany({
      where,
      orderBy: { placedAt: "desc" },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
      select: { id: true, number: true, customerName: true, email: true, placedAt: true, status: true, paymentStatus: true, total: true, currency: true, isPreorder: true, customRequestId: true, _count: { select: { items: true } } },
    }),
  ]);

  const query = (extra: Record<string, string>) => {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries({ ...params, ...extra })) if (value) search.set(key, value);
    return search.toString();
  };

  return (
    <>
      <PageHeader title="Orders" description={`${total} order${total === 1 ? "" : "s"} match.`}>
        <ButtonLink href={`/admin/orders/export?${query({ page: "" })}`} variant="outline" size="sm" prefetch={false}>
          Export CSV
        </ButtonLink>
      </PageHeader>

      <FilterBar>
        <div>
          <label htmlFor="q" className="label">
            Search
          </label>
          <input id="q" name="q" type="search" defaultValue={params.q} placeholder="Order number, name or email" className="input w-64" />
        </div>
        <div>
          <label htmlFor="status" className="label">
            Status
          </label>
          <select id="status" name="status" defaultValue={params.status ?? ""} className="input">
            <option value="">All</option>
            <option value="open">To fulfil</option>
            {STATUSES.map((status) => (
              <option key={status} value={status}>
                {humanize(status)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="payment" className="label">
            Payment
          </label>
          <select id="payment" name="payment" defaultValue={params.payment ?? ""} className="input">
            <option value="">All</option>
            {PAYMENTS.map((status) => (
              <option key={status} value={status}>
                {humanize(status)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="from" className="label">
            From
          </label>
          <input id="from" name="from" type="date" defaultValue={params.from} className="input" />
        </div>
        <div>
          <label htmlFor="to" className="label">
            To
          </label>
          <input id="to" name="to" type="date" defaultValue={params.to} className="input" />
        </div>
      </FilterBar>

      {orders.length ? (
        <Table caption="Orders" head={["Order", "Customer", "Placed", "Status", "Payment", "Total"]}>
          {orders.map((order) => (
            <tr key={order.id}>
              <td>
                <Link href={`/admin/orders/${order.id}`} className="font-semibold underline underline-offset-4">
                  {order.number}
                </Link>
                <span className="block text-xs text-muted">
                  {order._count.items} item{order._count.items === 1 ? "" : "s"}
                  {order.isPreorder ? " · pre-order" : ""}
                  {order.customRequestId ? " · custom" : ""}
                </span>
              </td>
              <td>
                {order.customerName}
                <span className="block text-xs text-muted">{order.email}</span>
              </td>
              <td className="whitespace-nowrap">{formatDateTime(order.placedAt, settings.locale)}</td>
              <td>
                <Badge tone={statusTone[order.status]}>{humanize(order.status)}</Badge>
              </td>
              <td>
                <Badge tone={paymentTone[order.paymentStatus]}>{humanize(order.paymentStatus)}</Badge>
              </td>
              <td className="whitespace-nowrap tabular-nums">{formatMoney(order.total, order.currency, settings.locale)}</td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty>No orders match.</Empty>
      )}
      <Pager page={page} pages={Math.ceil(total / PER_PAGE)} href={(target) => `/admin/orders?${query({ page: String(target) })}`} />
    </>
  );
}
