import Image from "next/image";
import { Badge } from "@/components/ui/badge";
import { ActionButton } from "@/components/ui/action-button";
import { cancelOwnOrderAction, payOrderAction } from "@/actions/checkout";
import { payableNow, type OrderDetail } from "@/services/orders";
import { providerLabel } from "@/services/payments";
import { getSettings } from "@/services/settings";
import { formatDate, formatDateTime, formatMoney, humanize } from "@/lib/utils";

type Address = { fullName?: string; phone?: string; line1?: string; line2?: string; city?: string; region?: string; postalCode?: string; country?: string };

export const statusTone = {
  PENDING: "warn",
  CONFIRMED: "success",
  PROCESSING: "paper",
  CUSTOMIZATION_IN_PROGRESS: "paper",
  READY_TO_SHIP: "paper",
  SHIPPED: "ink",
  DELIVERED: "success",
  CANCELLED: "danger",
  REFUNDED: "danger",
} as const;

export const paymentTone = {
  UNPAID: "warn",
  PENDING: "warn",
  PARTIALLY_PAID: "warn",
  PAID: "success",
  FAILED: "danger",
  CANCELLED: "danger",
  REFUNDED: "danger",
} as const;

function AddressBlock({ title, address }: { title: string; address: Address }) {
  return (
    <div>
      <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.16em] text-muted">{title}</h3>
      <address className="mt-2 text-sm not-italic leading-relaxed">
        {address.fullName}
        <br />
        {address.line1}
        {address.line2 ? (
          <>
            <br />
            {address.line2}
          </>
        ) : null}
        <br />
        {[address.city, address.region, address.postalCode].filter(Boolean).join(", ")}
        <br />
        {address.country}
        {address.phone ? (
          <>
            <br />
            {address.phone}
          </>
        ) : null}
      </address>
    </div>
  );
}

/** Customer-facing order page body: status, tracking, items with their personalisation, payments. */
export async function OrderView({ order, notice }: { order: OrderDetail; notice?: "success" | "cancelled" }) {
  const settings = await getSettings();
  const money = (amount: number) => formatMoney(amount, order.currency, settings.locale);
  const payable = payableNow(order);
  const pendingTransfer = order.payments.find((payment) => payment.provider === "bank_transfer" && payment.state === "PENDING");
  const shipment = order.shipments[0];
  const canCancel = order.status === "PENDING" && order.amountPaid === 0;

  return (
    <div className="space-y-10">
      <header>
        <p className="eyebrow">Order {order.number}</p>
        <h1 className="mt-2 text-4xl md:text-5xl">{order.status === "PENDING" && order.amountPaid === 0 ? "Order received" : humanize(order.status)}</h1>
        <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-ink-soft">
          Placed {formatDateTime(order.placedAt, settings.locale)}
          <Badge tone={statusTone[order.status]}>{humanize(order.status)}</Badge>
          <Badge tone={paymentTone[order.paymentStatus]}>Payment: {humanize(order.paymentStatus)}</Badge>
          {order.isPreorder ? <Badge tone="ink">Pre-order</Badge> : null}
        </p>
      </header>

      {/* The return URL from the gateway is only a hint. What is shown comes from the verified payment state. */}
      {notice === "success" && order.paymentStatus !== "PAID" && order.paymentStatus !== "PARTIALLY_PAID" ? (
        <p className="rounded-sm border border-brass/35 bg-brass-soft/15 px-4 py-3 text-sm text-walnut" role="status">
          Thank you. We are waiting for the payment provider to confirm your payment. This page updates once it does; refresh in a moment.
        </p>
      ) : null}
      {notice === "cancelled" && order.amountPaid === 0 ? (
        <p className="rounded-sm border border-danger/30 bg-danger/8 px-4 py-3 text-sm font-medium text-danger" role="status">
          The payment was not completed and nothing was charged. Your items are held while this order stays open.
        </p>
      ) : null}

      {pendingTransfer && !["CANCELLED", "REFUNDED"].includes(order.status) ? (
        <section className="rounded-sm border border-line bg-card p-6" aria-labelledby="transfer-title">
          <h2 id="transfer-title" className="text-2xl">
            Pay {money(pendingTransfer.amount)} by bank transfer
          </h2>
          <p className="mt-2 text-sm text-ink-soft">
            Use <strong>{order.number}</strong> as the payment reference. We confirm your order once the funds arrive.
          </p>
          <pre className="mt-4 whitespace-pre-wrap rounded-sm bg-bone p-4 font-sans text-sm">{settings.bankTransferInstructions ?? "Transfer details will be emailed to you."}</pre>
        </section>
      ) : null}

      {payable && order.paymentProvider === "stripe" ? (
        <section className="rounded-sm border border-line bg-card p-6">
          <h2 className="text-2xl">{payable.kind === "BALANCE" ? "Your balance is due" : "Complete your payment"}</h2>
          <p className="mt-2 text-sm text-ink-soft">
            {payable.kind === "DEPOSIT" ? "Pre-order deposit" : payable.kind === "BALANCE" ? "Remaining balance" : "Amount due"}: <strong>{money(payable.amount)}</strong>
          </p>
          <div className="mt-4">
            <ActionButton action={payOrderAction.bind(null, order.accessToken)} label={`Pay ${money(payable.amount)}`} pendingLabel="Opening secure payment…" />
          </div>
        </section>
      ) : null}

      {shipment?.trackingNumber || shipment?.shippedAt ? (
        <section aria-labelledby="tracking-title">
          <h2 id="tracking-title" className="text-2xl">
            Tracking
          </h2>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
            {shipment.carrier ? (
              <>
                <dt className="text-muted">Carrier</dt>
                <dd>{shipment.carrier}</dd>
              </>
            ) : null}
            {shipment.trackingNumber ? (
              <>
                <dt className="text-muted">Tracking number</dt>
                <dd>
                  {shipment.trackingUrl ? (
                    <a href={shipment.trackingUrl} target="_blank" rel="noopener noreferrer" className="underline decoration-brass underline-offset-4">
                      {shipment.trackingNumber}
                    </a>
                  ) : (
                    shipment.trackingNumber
                  )}
                </dd>
              </>
            ) : null}
            {shipment.shippedAt ? (
              <>
                <dt className="text-muted">Shipped</dt>
                <dd>{formatDate(shipment.shippedAt, settings.locale)}</dd>
              </>
            ) : null}
            {shipment.deliveredAt ? (
              <>
                <dt className="text-muted">Delivered</dt>
                <dd>{formatDate(shipment.deliveredAt, settings.locale)}</dd>
              </>
            ) : null}
          </dl>
        </section>
      ) : null}

      <section aria-labelledby="items-title">
        <h2 id="items-title" className="text-2xl">
          Items
        </h2>
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {order.items.map((item) => (
            <li key={item.id} className="grid grid-cols-[4.5rem_1fr_auto] gap-4 py-5">
              <span className="relative block aspect-[4/5] overflow-hidden rounded-sm bg-bone">
                {item.imageUrl ? <Image src={item.imageUrl} alt="" fill sizes="72px" className="object-cover" /> : null}
              </span>
              <div className="min-w-0 text-sm">
                <p className="text-base font-semibold">{item.productName}</p>
                <p className="text-muted">
                  {item.variantName ? `${item.variantName} · ` : ""}SKU {item.sku} · Qty {item.quantity}
                </p>
                {item.customizations.length ? (
                  <dl className="mt-2 space-y-0.5">
                    {item.customizations.map((entry) => (
                      <div key={entry.id} className="flex gap-2">
                        <dt className="shrink-0 text-muted">{entry.label}:</dt>
                        <dd className="min-w-0 break-words whitespace-pre-line">
                          {entry.fileUrl ? (
                            <a href={entry.fileUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
                              View file
                            </a>
                          ) : (
                            entry.value
                          )}
                          {entry.priceDelta ? <span className="text-muted"> (+{money(entry.priceDelta)})</span> : null}
                        </dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
                {item.giftWrapPrice || item.giftMessage ? (
                  <p className="mt-2">
                    <span className="text-muted">Gift packaging</span>
                    {item.giftMessage ? `: “${item.giftMessage}”` : ""}
                  </p>
                ) : null}
                {item.preOrder ? (
                  <p className="mt-2 rounded-sm bg-brass-soft/15 px-3 py-2 text-walnut">
                    <strong>Pre-order: {humanize(item.preOrder.status)}.</strong> Expected {item.preOrder.expectedAt ? formatDate(item.preOrder.expectedAt, settings.locale) : "date to be confirmed"}. Deposit {money(item.preOrder.depositAmount)}
                    {item.preOrder.balanceAmount > 0 ? `, balance ${money(item.preOrder.balanceAmount)}${item.preOrder.balancePaidAt ? " (paid)" : ""}` : ""}.
                  </p>
                ) : null}
              </div>
              <p className="text-right font-semibold tabular-nums">{money(item.lineTotal + item.giftWrapPrice)}</p>
            </li>
          ))}
        </ul>

        <dl className="ml-auto mt-5 max-w-sm space-y-1.5 text-sm">
          <div className="flex justify-between">
            <dt>Subtotal</dt>
            <dd className="tabular-nums">{money(order.subtotal)}</dd>
          </div>
          {order.discountTotal ? (
            <div className="flex justify-between text-success">
              <dt>Discount{order.couponCode ? ` (${order.couponCode})` : ""}</dt>
              <dd className="tabular-nums">−{money(order.discountTotal)}</dd>
            </div>
          ) : null}
          {order.giftWrapTotal ? (
            <div className="flex justify-between">
              <dt>Gift packaging</dt>
              <dd className="tabular-nums">{money(order.giftWrapTotal)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between">
            <dt>Delivery{order.shippingMethod ? ` (${order.shippingMethod})` : ""}</dt>
            <dd className="tabular-nums">{order.shippingTotal ? money(order.shippingTotal) : "Free"}</dd>
          </div>
          <div className="flex justify-between border-t border-line pt-2 text-base font-semibold">
            <dt>Total</dt>
            <dd className="tabular-nums">{money(order.total)}</dd>
          </div>
          <div className="flex justify-between">
            <dt>Paid</dt>
            <dd className="tabular-nums">{money(order.amountPaid)}</dd>
          </div>
          {order.amountRefunded ? (
            <div className="flex justify-between">
              <dt>Refunded</dt>
              <dd className="tabular-nums">{money(order.amountRefunded)}</dd>
            </div>
          ) : null}
          {order.total - order.amountPaid > 0 && !["CANCELLED", "REFUNDED"].includes(order.status) ? (
            <div className="flex justify-between font-semibold">
              <dt>Outstanding</dt>
              <dd className="tabular-nums">{money(order.total - order.amountPaid)}</dd>
            </div>
          ) : null}
        </dl>
      </section>

      <section className="grid gap-8 sm:grid-cols-3">
        <AddressBlock title="Delivery address" address={order.shippingAddress as Address} />
        <AddressBlock title="Billing address" address={order.billingAddress as Address} />
        <div>
          <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.16em] text-muted">Payment</h3>
          <p className="mt-2 text-sm">{providerLabel[order.paymentProvider] ?? order.paymentProvider}</p>
          <ul className="mt-1 space-y-0.5 text-sm text-muted">
            {order.payments
              .filter((payment) => payment.state === "SUCCEEDED" && payment.amount > 0)
              .map((payment) => (
                <li key={payment.id}>
                  {humanize(payment.kind)} {money(payment.amount)} · {formatDate(payment.updatedAt, settings.locale)}
                </li>
              ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="history-title">
        <h2 id="history-title" className="text-2xl">
          History
        </h2>
        <ol className="mt-4 space-y-3 border-l border-line pl-5 text-sm">
          {order.events.map((event) => (
            <li key={event.id} className="relative">
              <span aria-hidden="true" className="absolute -left-[1.6rem] top-1.5 size-2 rounded-full bg-brass" />
              <p className="font-semibold">{humanize(event.status)}</p>
              {event.note ? <p className="text-ink-soft">{event.note}</p> : null}
              <p className="text-muted">{formatDateTime(event.createdAt, settings.locale)}</p>
            </li>
          ))}
        </ol>
      </section>

      {canCancel ? (
        <section className="border-t border-line pt-6">
          <ActionButton action={cancelOwnOrderAction.bind(null, order.accessToken)} label="Cancel this order" pendingLabel="Cancelling…" variant="outline" size="sm" />
        </section>
      ) : null}
    </div>
  );
}
