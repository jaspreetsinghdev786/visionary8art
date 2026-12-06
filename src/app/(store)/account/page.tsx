import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { paymentTone, statusTone } from "@/components/store/order-view";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/services/settings";
import { formatDate, formatMoney, humanize } from "@/lib/utils";

export default async function AccountPage() {
  const user = await requireUser("/account");
  const [settings, orders, counts] = await Promise.all([
    getSettings(),
    db.order.findMany({ where: { userId: user.id }, orderBy: { placedAt: "desc" }, take: 3, select: { id: true, number: true, placedAt: true, status: true, paymentStatus: true, total: true, currency: true } }),
    Promise.all([
      db.order.count({ where: { userId: user.id } }),
      db.preOrder.count({ where: { userId: user.id, status: { notIn: ["CANCELLED", "CONVERTED"] } } }),
      db.customOrderRequest.count({ where: { userId: user.id } }),
      db.wishlist.count({ where: { userId: user.id } }),
    ]),
  ]);
  const [orderCount, preorderCount, requestCount, wishlistCount] = counts;

  const tiles = [
    { href: "/account/orders", label: "Orders", value: orderCount },
    { href: "/account/preorders", label: "Open pre-orders", value: preorderCount },
    { href: "/account/requests", label: "Custom requests", value: requestCount },
    { href: "/account/wishlist", label: "Wishlist", value: wishlistCount },
  ];

  return (
    <div className="space-y-12">
      <h1 className="text-4xl md:text-5xl">Hello, {user.name.split(" ")[0]}</h1>

      <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {tiles.map((tile) => (
          <li key={tile.href}>
            <Link href={tile.href} className="block rounded-sm border border-line bg-card p-5 transition-colors hover:border-ink">
              <span className="block text-3xl font-semibold tabular-nums">{tile.value}</span>
              <span className="mt-1 block text-sm text-muted">{tile.label}</span>
            </Link>
          </li>
        ))}
      </ul>

      <section aria-labelledby="recent-title">
        <div className="flex items-end justify-between gap-4">
          <h2 id="recent-title" className="text-2xl">
            Recent orders
          </h2>
          {orderCount > 3 ? (
            <Link href="/account/orders" className="text-sm font-semibold underline decoration-brass underline-offset-4">
              All orders
            </Link>
          ) : null}
        </div>
        {orders.length ? (
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {orders.map((order) => (
              <li key={order.id}>
                <Link href={`/account/orders/${order.id}`} className="flex flex-wrap items-center justify-between gap-3 py-4 hover:bg-ink/3">
                  <span>
                    <span className="block font-semibold">{order.number}</span>
                    <span className="block text-sm text-muted">{formatDate(order.placedAt, settings.locale)}</span>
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
          <div className="mt-4 rounded-sm border border-line bg-card p-8">
            <p className="text-ink-soft">You have not placed an order yet.</p>
            <ButtonLink href="/shop" className="mt-4">
              Shop all
            </ButtonLink>
          </div>
        )}
      </section>
    </div>
  );
}
