import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/services/settings";
import { formatDate, formatMoney, humanize } from "@/lib/utils";

export const metadata: Metadata = { title: "Pre-orders" };

const tone = { AWAITING_PAYMENT: "warn", CONFIRMED: "success", IN_PRODUCTION: "paper", READY: "brass", BALANCE_DUE: "warn", CONVERTED: "success", CANCELLED: "danger" } as const;

const explain: Record<keyof typeof tone, string> = {
  AWAITING_PAYMENT: "Your place is held once payment is received.",
  CONFIRMED: "Your pre-order is confirmed.",
  IN_PRODUCTION: "Your piece is being made.",
  READY: "Your piece is ready and will ship soon.",
  BALANCE_DUE: "The remaining balance is due before we ship.",
  CONVERTED: "This pre-order has moved to a normal order.",
  CANCELLED: "This pre-order was cancelled.",
};

export default async function PreordersPage() {
  const user = await requireUser("/account/preorders");
  const [settings, preorders] = await Promise.all([
    getSettings(),
    db.preOrder.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      include: { orderItem: { select: { productName: true, variantName: true, order: { select: { id: true, number: true, currency: true } } } } },
    }),
  ]);

  return (
    <div>
      <h1 className="text-4xl md:text-5xl">Pre-orders</h1>
      {preorders.length ? (
        <ul className="mt-8 space-y-4">
          {preorders.map((preorder) => {
            const order = preorder.orderItem.order;
            const money = (amount: number) => formatMoney(amount, order.currency, settings.locale);
            const balanceOpen = preorder.balanceAmount > 0 && !preorder.balancePaidAt;
            return (
              <li key={preorder.id} className="rounded-sm border border-line bg-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">
                      {preorder.orderItem.productName}
                      {preorder.orderItem.variantName ? ` · ${preorder.orderItem.variantName}` : ""} × {preorder.quantity}
                    </p>
                    <p className="text-sm text-muted">Order {order.number}</p>
                  </div>
                  <Badge tone={tone[preorder.status]}>{humanize(preorder.status)}</Badge>
                </div>
                <p className="mt-3 text-sm text-ink-soft">{explain[preorder.status]}</p>
                <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
                  <dt className="text-muted">Expected</dt>
                  <dd>{preorder.expectedAt ? formatDate(preorder.expectedAt, settings.locale) : "Date to be confirmed"}</dd>
                  <dt className="text-muted">{preorder.balanceAmount > 0 ? "Deposit" : "Paid in full"}</dt>
                  <dd className="tabular-nums">{money(preorder.depositAmount)}</dd>
                  {preorder.balanceAmount > 0 ? (
                    <>
                      <dt className="text-muted">Balance</dt>
                      <dd className="tabular-nums">
                        {money(preorder.balanceAmount)} {balanceOpen ? "(not yet paid)" : `(paid ${formatDate(preorder.balancePaidAt!, settings.locale)})`}
                      </dd>
                    </>
                  ) : null}
                </dl>
                <p className="mt-4">
                  <Link href={`/account/orders/${order.id}`} className="text-sm font-semibold underline decoration-brass underline-offset-4">
                    {preorder.status === "BALANCE_DUE" ? "Pay the balance" : "View order"}
                  </Link>
                </p>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="mt-8 rounded-sm border border-line bg-card p-8">
          <p className="text-ink-soft">You have no pre-orders.</p>
          <ButtonLink href="/shop?availability=preorder" className="mt-4">
            See pre-order pieces
          </ButtonLink>
        </div>
      )}
    </div>
  );
}
