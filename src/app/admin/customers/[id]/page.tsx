import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { saveCustomerAction } from "@/actions/admin/store";
import { AdminForm } from "@/components/admin/admin-form";
import { Empty, PageHeader, Panel, Table } from "@/components/admin/ui";
import { paymentTone, statusTone } from "@/components/store/order-view";
import { Badge } from "@/components/ui/badge";
import { SelectField, TextAreaField } from "@/components/ui/field";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/services/settings";
import { formatDate, formatMoney, humanize } from "@/lib/utils";

export const metadata: Metadata = { title: "Customer" };

type Props = { params: Promise<{ id: string }> };

export default async function AdminCustomerPage({ params }: Props) {
  await requireAdmin("customers");
  const { id } = await params;
  const [settings, customer] = await Promise.all([
    getSettings(),
    db.user.findFirst({
      where: { id, role: "CUSTOMER" },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        status: true,
        createdAt: true,
        customer: { select: { notes: true, marketingOptIn: true } },
        addresses: { orderBy: { isDefault: "desc" } },
        orders: { orderBy: { placedAt: "desc" }, take: 50, select: { id: true, number: true, placedAt: true, status: true, paymentStatus: true, total: true, currency: true } },
        _count: { select: { reviews: true, wishlist: true, customRequests: true } },
      },
    }),
  ]);
  if (!customer) notFound();

  return (
    <>
      <p className="mb-3 text-sm">
        <Link href="/admin/customers" className="underline underline-offset-4">
          All customers
        </Link>
      </p>
      <PageHeader title={customer.name} description={`Joined ${formatDate(customer.createdAt, settings.locale)}`}>
        <Badge tone={customer.status === "ACTIVE" ? "success" : "danger"}>{customer.status === "ACTIVE" ? "Active" : "Suspended"}</Badge>
      </PageHeader>

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <section>
            <h2 className="mb-3 font-sans text-lg font-semibold tracking-normal">Orders</h2>
            {customer.orders.length ? (
              <Table caption="Orders by this customer" head={["Order", "Placed", "Status", "Payment", "Total"]}>
                {customer.orders.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <Link href={`/admin/orders/${order.id}`} className="font-semibold underline underline-offset-4">
                        {order.number}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap">{formatDate(order.placedAt, settings.locale)}</td>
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
              <Empty>No orders yet.</Empty>
            )}
          </section>

          <Panel title="Saved addresses">
            {customer.addresses.length ? (
              <ul className="grid gap-4 sm:grid-cols-2">
                {customer.addresses.map((address) => (
                  <li key={address.id}>
                    <address className="text-sm not-italic text-ink-soft">
                      <span className="block font-semibold text-ink">
                        {address.fullName}
                        {address.isDefault ? " (default)" : ""}
                      </span>
                      <span className="block">{address.line1}</span>
                      {address.line2 ? <span className="block">{address.line2}</span> : null}
                      <span className="block">{[address.city, address.region, address.postalCode].filter(Boolean).join(", ")}</span>
                      <span className="block">{address.country}</span>
                      {address.phone ? <span className="block">{address.phone}</span> : null}
                    </address>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">No saved addresses.</p>
            )}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Contact">
            <p className="text-sm">
              <a href={`mailto:${customer.email}`} className="underline underline-offset-4">
                {customer.email}
              </a>
            </p>
            {customer.phone ? <p className="text-sm text-ink-soft">{customer.phone}</p> : null}
            <p className="mt-3 text-sm text-muted">
              {customer._count.reviews} review{customer._count.reviews === 1 ? "" : "s"} · {customer._count.wishlist} wishlist item{customer._count.wishlist === 1 ? "" : "s"} · {customer._count.customRequests} custom request{customer._count.customRequests === 1 ? "" : "s"}
            </p>
            <p className="mt-1 text-sm text-muted">Marketing emails: {customer.customer?.marketingOptIn ? "opted in" : "not opted in"}</p>
          </Panel>

          <Panel title="Account" description="Suspending signs the customer out everywhere and blocks sign-in. Their orders are kept.">
            <AdminForm action={saveCustomerAction.bind(null, customer.id)} submitLabel="Save customer">
              <SelectField label="Status" name="status" defaultValue={customer.status}>
                <option value="ACTIVE">Active</option>
                <option value="SUSPENDED">Suspended</option>
              </SelectField>
              <TextAreaField label="Staff notes" name="notes" defaultValue={customer.customer?.notes ?? ""} rows={5} maxLength={4000} hint="Staff only. Customers never see this." />
            </AdminForm>
          </Panel>
        </div>
      </div>
    </>
  );
}
