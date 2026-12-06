import type { Metadata } from "next";
import Link from "next/link";
import { updatePreorderAction } from "@/actions/admin/orders";
import { AdminForm } from "@/components/admin/admin-form";
import { Empty, FilterBar, PageHeader } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { dateInput } from "@/lib/admin";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/services/settings";
import { formatDate, formatMoney, humanize } from "@/lib/utils";

export const metadata: Metadata = { title: "Pre-orders" };

const tone = { AWAITING_PAYMENT: "warn", CONFIRMED: "success", IN_PRODUCTION: "paper", READY: "brass", BALANCE_DUE: "warn", CONVERTED: "success", CANCELLED: "danger" } as const;
const OPEN = ["AWAITING_PAYMENT", "CONFIRMED", "IN_PRODUCTION", "READY", "BALANCE_DUE"] as const;
const small = "input !min-h-10 !py-1.5 text-sm";

type Props = { searchParams: Promise<{ show?: string }> };

export default async function AdminPreordersPage({ searchParams }: Props) {
  await requireAdmin("preorders");
  const { show } = await searchParams;
  const [settings, preorders, products] = await Promise.all([
    getSettings(),
    db.preOrder.findMany({
      where: show === "all" ? {} : { status: { in: [...OPEN] } },
      orderBy: [{ expectedAt: "asc" }, { createdAt: "asc" }],
      take: 200,
      include: { orderItem: { select: { productName: true, variantName: true, order: { select: { id: true, number: true, customerName: true, currency: true, total: true, amountPaid: true } } } } },
    }),
    db.product.findMany({ where: { preorderEnabled: true }, orderBy: { name: "asc" }, select: { id: true, name: true, preorderCount: true, preorderMaxQuantity: true, preorderAvailableAt: true } }),
  ]);

  return (
    <>
      <PageHeader title="Pre-orders" description="Each line is one pre-ordered item. Updating it emails the customer." />

      {products.length ? (
        <ul className="mb-6 flex flex-wrap gap-3 text-sm">
          {products.map((product) => (
            <li key={product.id} className="rounded-md border border-line bg-card px-4 py-3">
              <Link href={`/admin/products/${product.id}`} className="font-semibold underline underline-offset-4">
                {product.name}
              </Link>
              <span className="block text-muted">
                {product.preorderCount} reserved{product.preorderMaxQuantity ? ` of ${product.preorderMaxQuantity}` : ""} · expected {product.preorderAvailableAt ? formatDate(product.preorderAvailableAt, settings.locale) : "date not set"}
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      <FilterBar>
        <div>
          <label htmlFor="show" className="label">
            Show
          </label>
          <select id="show" name="show" defaultValue={show ?? ""} className="input">
            <option value="">Open pre-orders</option>
            <option value="all">All, including closed</option>
          </select>
        </div>
      </FilterBar>

      {preorders.length ? (
        <ul className="space-y-4">
          {preorders.map((preorder) => {
            const order = preorder.orderItem.order;
            const money = (amount: number) => formatMoney(amount, order.currency, settings.locale);
            const outstanding = order.total - order.amountPaid;
            const editable = ["CONFIRMED", "IN_PRODUCTION", "READY", "BALANCE_DUE"].includes(preorder.status);
            return (
              <li key={preorder.id} className="rounded-md border border-line bg-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">
                      {preorder.quantity} × {preorder.orderItem.productName}
                      {preorder.orderItem.variantName ? ` · ${preorder.orderItem.variantName}` : ""}
                    </p>
                    <p className="text-sm text-muted">
                      <Link href={`/admin/orders/${order.id}`} className="underline underline-offset-4">
                        {order.number}
                      </Link>{" "}
                      · {order.customerName} · deposit {money(preorder.depositAmount)} · balance {money(preorder.balanceAmount)}
                      {preorder.balancePaidAt ? ` (paid ${formatDate(preorder.balancePaidAt, settings.locale)})` : ""}
                    </p>
                  </div>
                  <Badge tone={tone[preorder.status]}>{humanize(preorder.status)}</Badge>
                </div>
                {editable ? (
                  <AdminForm action={updatePreorderAction.bind(null, preorder.id)} submitLabel="Update and notify" size="sm" variant="outline" className="mt-4 space-y-3">
                    <div className="grid gap-3 sm:grid-cols-[12rem_14rem_1fr]">
                      <label className="block text-xs font-semibold text-muted">
                        Expected date
                        <input type="date" name="expectedAt" defaultValue={dateInput(preorder.expectedAt)} className={`${small} mt-1 font-normal text-ink`} />
                      </label>
                      <label className="block text-xs font-semibold text-muted">
                        Status
                        <select name="status" defaultValue={preorder.status} className={`${small} mt-1 font-normal text-ink`}>
                          <option value="CONFIRMED">Confirmed</option>
                          <option value="IN_PRODUCTION">In production</option>
                          <option value="READY">Ready</option>
                          {outstanding > 0 ? <option value="BALANCE_DUE">Request balance ({money(outstanding)})</option> : null}
                        </select>
                      </label>
                      <label className="block text-xs font-semibold text-muted">
                        Message to the customer (optional)
                        <input name="note" maxLength={1000} className={`${small} mt-1 font-normal text-ink`} />
                      </label>
                    </div>
                  </AdminForm>
                ) : (
                  <p className="mt-3 text-sm text-muted">
                    {preorder.status === "AWAITING_PAYMENT" ? "Waiting for the first payment. It becomes editable once that is confirmed." : "Closed."}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty>No pre-orders to show.</Empty>
      )}
    </>
  );
}
