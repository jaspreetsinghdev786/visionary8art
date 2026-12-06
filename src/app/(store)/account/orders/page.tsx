import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { paymentTone, statusTone } from "@/components/store/order-view";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/services/settings";
import { formatDate, formatMoney, humanize } from "@/lib/utils";

export const metadata: Metadata = { title: "Orders" };

export default async function AccountOrdersPage() {
  const user = await requireUser("/account/orders");
  const [settings, orders] = await Promise.all([
    getSettings(),
    db.order.findMany({
      where: { userId: user.id },
      orderBy: { placedAt: "desc" },
      take: 100,
      select: { id: true, number: true, placedAt: true, status: true, paymentStatus: true, total: true, currency: true, _count: { select: { items: true } } },
    }),
  ]);

  return (
    <div>
      <h1 className="text-4xl md:text-5xl">Orders</h1>
      {orders.length ? (
        <ul className="mt-8 divide-y divide-line border-y border-line">
          {orders.map((order) => (
            <li key={order.id}>
              <Link href={`/account/orders/${order.id}`} className="flex flex-wrap items-center justify-between gap-3 py-4 hover:bg-ink/3">
                <span>
                  <span className="block font-semibold">{order.number}</span>
                  <span className="block text-sm text-muted">
                    {formatDate(order.placedAt, settings.locale)} · {order._count.items} {order._count.items === 1 ? "item" : "items"}
                  </span>
                </span>
                <span className="flex flex-wrap items-center gap-2">
                  <Badge tone={statusTone[order.status]}>{humanize(order.status)}</Badge>
                  <Badge tone={paymentTone[order.paymentStatus]}>{humanize(order.paymentStatus)}</Badge>
                  <span className="font-semibold tabular-nums">{formatMoney(order.total, order.currency, settings.locale)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-8 rounded-sm border border-line bg-card p-8">
          <p className="text-ink-soft">You have not placed an order yet.</p>
          <ButtonLink href="/shop" className="mt-4">
            Shop all
          </ButtonLink>
        </div>
      )}
      <p className="mt-6 text-sm text-muted">
        Ordered as a guest?{" "}
        <Link href="/order-tracking" className="underline decoration-brass underline-offset-4">
          Find it with your order number
        </Link>
        .
      </p>
    </div>
  );
}
