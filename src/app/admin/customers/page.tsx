import type { Metadata } from "next";
import Link from "next/link";
import { Empty, FilterBar, PageHeader, Pager, Table } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/services/settings";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Customers" };

const PER_PAGE = 30;

type Props = { searchParams: Promise<{ q?: string; page?: string }> };

export default async function AdminCustomersPage({ searchParams }: Props) {
  await requireAdmin("customers");
  const params = await searchParams;
  const q = params.q?.trim().slice(0, 80);
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const where = {
    role: "CUSTOMER" as const,
    ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" as const } }, { email: { contains: q, mode: "insensitive" as const } }] } : {}),
  };

  const [settings, total, customers] = await Promise.all([
    getSettings(),
    db.user.count({ where }),
    db.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
      select: { id: true, name: true, email: true, status: true, createdAt: true, _count: { select: { orders: true } } },
    }),
  ]);

  return (
    <>
      <PageHeader title="Customers" description={`${total} registered customer${total === 1 ? "" : "s"}. Guest checkouts appear only on their orders.`} />
      <FilterBar>
        <div>
          <label htmlFor="q" className="label">
            Search
          </label>
          <input id="q" name="q" type="search" defaultValue={q} placeholder="Name or email" className="input w-64" />
        </div>
      </FilterBar>
      {customers.length ? (
        <Table caption="Customers" head={["Customer", "Joined", "Orders", "Status"]}>
          {customers.map((customer) => (
            <tr key={customer.id}>
              <td>
                <Link href={`/admin/customers/${customer.id}`} className="font-semibold underline underline-offset-4">
                  {customer.name}
                </Link>
                <span className="block text-xs text-muted">{customer.email}</span>
              </td>
              <td className="whitespace-nowrap">{formatDate(customer.createdAt, settings.locale)}</td>
              <td className="tabular-nums">{customer._count.orders}</td>
              <td>
                <Badge tone={customer.status === "ACTIVE" ? "success" : "danger"}>{customer.status === "ACTIVE" ? "Active" : "Suspended"}</Badge>
              </td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty>No customers match.</Empty>
      )}
      <Pager page={page} pages={Math.ceil(total / PER_PAGE)} href={(target) => `/admin/customers?${new URLSearchParams({ ...(q ? { q } : {}), page: String(target) })}`} />
    </>
  );
}
