import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cancelOrderAction, confirmBankPaymentAction, refundOrderAction, saveInternalNoteAction, updateOrderStatusAction } from "@/actions/admin/orders";
import { AdminForm } from "@/components/admin/admin-form";
import { ConfirmCheck, PageHeader, Panel } from "@/components/admin/ui";
import { paymentTone, statusTone } from "@/components/store/order-view";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { db } from "@/lib/db";
import { can, requireAdmin } from "@/lib/auth";
import { providerLabel } from "@/services/payments";
import { getSettings } from "@/services/settings";
import { formatDate, formatDateTime, formatMoney, humanize, moneyInput } from "@/lib/utils";

export const metadata: Metadata = { title: "Order" };

type Props = { params: Promise<{ id: string }> };

const NEXT_STATUSES = ["PENDING", "CONFIRMED", "PROCESSING", "CUSTOMIZATION_IN_PROGRESS", "READY_TO_SHIP", "SHIPPED", "DELIVERED"];
const CLOSED = ["CANCELLED", "REFUNDED"];

function Address({ value }: { value: unknown }) {
  const address = (value ?? {}) as Record<string, string | null>;
  return (
    <address className="text-sm not-italic text-ink-soft">
      {[address.fullName, address.line1, address.line2, [address.city, address.region, address.postalCode].filter(Boolean).join(", "), address.country, address.phone].filter(Boolean).map((line) => (
        <span key={line} className="block">
          {line}
        </span>
      ))}
    </address>
  );
}

/** Label wrapped around its control, for forms that repeat a field name on the page. */
function Wrapped({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm font-semibold">
      {label}
      <span className="mt-1.5 block font-normal">{children}</span>
    </label>
  );
}

export default async function AdminOrderPage({ params }: Props) {
  const admin = await requireAdmin("orders");
  const { id } = await params;
  const [settings, order] = await Promise.all([
    getSettings(),
    db.order.findUnique({
      where: { id },
      include: {
        items: { orderBy: { createdAt: "asc" }, include: { customizations: true, preOrder: true } },
        payments: { orderBy: { createdAt: "asc" } },
        shipments: true,
        events: { orderBy: { createdAt: "desc" }, include: { user: { select: { name: true } } } },
        notifications: { orderBy: { createdAt: "desc" }, take: 20, select: { id: true, subject: true, status: true, createdAt: true } },
        customRequest: { select: { id: true, reference: true } },
      },
    }),
  ]);
  if (!order) notFound();

  const money = (amount: number) => formatMoney(amount, order.currency, settings.locale);
  const shipment = order.shipments[0];
  const closed = CLOSED.includes(order.status);
  const refundable = order.amountPaid - order.amountRefunded;
  const canCancel = !closed && !["SHIPPED", "DELIVERED"].includes(order.status);

  return (
    <>
      <p className="mb-3 text-sm">
        <Link href="/admin/orders" className="underline underline-offset-4">
          All orders
        </Link>
      </p>
      <PageHeader title={order.number} description={`Placed ${formatDateTime(order.placedAt, settings.locale)}`}>
        <Badge tone={statusTone[order.status]}>{humanize(order.status)}</Badge>
        <Badge tone={paymentTone[order.paymentStatus]}>{humanize(order.paymentStatus)}</Badge>
        <ButtonLink href={`/orders/${order.accessToken}`} variant="outline" size="sm" target="_blank">
          Customer view
        </ButtonLink>
      </PageHeader>

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <Panel title="Items">
            <ul className="divide-y divide-line">
              {order.items.map((item) => (
                <li key={item.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap justify-between gap-3">
                    <div>
                      <p className="font-semibold">
                        {item.quantity} × {item.productName}
                        {item.variantName ? ` · ${item.variantName}` : ""}
                      </p>
                      <p className="text-xs text-muted">
                        SKU {item.sku} · {money(item.unitPrice)} each
                        {item.customizationTotal ? ` (includes ${money(item.customizationTotal)} customization)` : ""}
                        {item.giftWrapPrice ? ` + ${money(item.giftWrapPrice)} gift packaging` : ""}
                      </p>
                    </div>
                    <p className="font-semibold tabular-nums">{money(item.lineTotal + item.giftWrapPrice)}</p>
                  </div>
                  {item.preOrder ? (
                    <p className="mt-1 text-sm">
                      <Badge tone="warn">Pre-order: {humanize(item.preOrder.status)}</Badge>{" "}
                      <span className="text-muted">
                        Expected {item.preOrder.expectedAt ? formatDate(item.preOrder.expectedAt, settings.locale) : "date to be confirmed"} · deposit {money(item.preOrder.depositAmount)} · balance {money(item.preOrder.balanceAmount)}
                      </span>
                    </p>
                  ) : null}
                  {item.customizations.length ? (
                    <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-sm bg-bone/60 p-3 text-sm">
                      {item.customizations.map((choice) => (
                        <div key={choice.id} className="contents">
                          <dt className="text-muted">{choice.label}</dt>
                          <dd className="break-words">
                            {choice.fileUrl ? (
                              <a href={choice.fileUrl} target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-4">
                                Open uploaded file
                              </a>
                            ) : (
                              choice.value
                            )}
                            {choice.priceDelta ? <span className="text-muted"> (+{money(choice.priceDelta)})</span> : null}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}
                  {item.giftMessage ? (
                    <p className="mt-2 rounded-sm bg-bone/60 p-3 text-sm">
                      <span className="text-muted">Gift message: </span>
                      {item.giftMessage}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
            <dl className="mt-4 space-y-1 border-t border-line pt-4 text-sm">
              {[
                ["Subtotal", money(order.subtotal)],
                order.discountTotal ? [`Discount${order.couponCode ? ` (${order.couponCode})` : ""}`, `−${money(order.discountTotal)}`] : null,
                order.giftWrapTotal ? ["Gift packaging", money(order.giftWrapTotal)] : null,
                [`Delivery${order.shippingMethod ? ` (${order.shippingMethod})` : ""}`, money(order.shippingTotal)],
              ]
                .filter((row): row is string[] => Boolean(row))
                .map(([label, value]) => (
                  <div key={label} className="flex justify-between">
                    <dt className="text-muted">{label}</dt>
                    <dd className="tabular-nums">{value}</dd>
                  </div>
                ))}
              <div className="flex justify-between border-t border-line pt-2 text-base font-semibold">
                <dt>Total</dt>
                <dd className="tabular-nums">{money(order.total)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Paid</dt>
                <dd className="tabular-nums">{money(order.amountPaid)}</dd>
              </div>
              {order.amountRefunded ? (
                <div className="flex justify-between">
                  <dt className="text-muted">Refunded</dt>
                  <dd className="tabular-nums">{money(order.amountRefunded)}</dd>
                </div>
              ) : null}
              {order.total - order.amountPaid > 0 && !closed ? (
                <div className="flex justify-between font-semibold text-danger">
                  <dt>Outstanding</dt>
                  <dd className="tabular-nums">{money(order.total - order.amountPaid)}</dd>
                </div>
              ) : null}
            </dl>
          </Panel>

          <Panel title="Payments" description={`Method: ${providerLabel[order.paymentProvider] ?? order.paymentProvider}. Card payments are confirmed only by Stripe's signed webhook.`}>
            {order.payments.length ? (
              <ul className="divide-y divide-line text-sm">
                {order.payments.map((payment) => (
                  <li key={payment.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span>
                        <span className="font-semibold">{humanize(payment.kind)}</span> · {providerLabel[payment.provider] ?? payment.provider} · {formatDateTime(payment.createdAt, settings.locale)}
                      </span>
                      <span className="flex items-center gap-2">
                        <Badge tone={payment.state === "SUCCEEDED" ? "success" : payment.state === "PENDING" ? "warn" : "danger"}>{humanize(payment.state)}</Badge>
                        <span className="font-semibold tabular-nums">
                          {payment.kind === "REFUND" ? "−" : ""}
                          {money(payment.amount)}
                        </span>
                      </span>
                    </div>
                    {payment.note ? <p className="mt-1 text-muted">{payment.note}</p> : null}
                    {payment.provider === "bank_transfer" && payment.state === "PENDING" ? (
                      <AdminForm action={confirmBankPaymentAction.bind(null, payment.id)} submitLabel="Confirm payment received" pendingLabel="Confirming…" size="sm" className="mt-3 space-y-2 rounded-sm bg-bone/60 p-3">
                        <ConfirmCheck label={`I have checked the bank account: ${money(payment.amount)} for ${order.number} has arrived.`} />
                      </AdminForm>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">No payment has been started for this order.</p>
            )}
          </Panel>

          <Panel title="History">
            <ol className="space-y-3 text-sm">
              {order.events.map((event) => (
                <li key={event.id} className="border-l-2 border-line pl-3">
                  <p>
                    <span className="font-semibold">{humanize(event.status)}</span>
                    <span className="text-muted">
                      {" "}
                      · {formatDateTime(event.createdAt, settings.locale)}
                      {event.user ? ` · ${event.user.name}` : ""}
                    </span>
                  </p>
                  {event.note ? <p className="whitespace-pre-line text-ink-soft">{event.note}</p> : null}
                </li>
              ))}
            </ol>
          </Panel>

          <Panel title="Emails for this order" description="“Logged” means no email provider is configured, so the message was recorded but not delivered.">
            {order.notifications.length ? (
              <ul className="space-y-1 text-sm">
                {order.notifications.map((note) => (
                  <li key={note.id} className="flex flex-wrap justify-between gap-2">
                    <span>{note.subject}</span>
                    <span className="text-muted">
                      {humanize(note.status)} · {formatDateTime(note.createdAt, settings.locale)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">No emails yet.</p>
            )}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Customer">
            <p className="font-semibold">{order.customerName}</p>
            <p className="text-sm">
              <a href={`mailto:${order.email}`} className="underline underline-offset-4">
                {order.email}
              </a>
            </p>
            {order.phone ? <p className="text-sm text-ink-soft">{order.phone}</p> : null}
            {order.userId && can(admin.role, "customers") ? (
              <p className="mt-1 text-sm">
                <Link href={`/admin/customers/${order.userId}`} className="underline underline-offset-4">
                  Customer record
                </Link>
              </p>
            ) : order.userId ? null : (
              <p className="mt-1 text-sm text-muted">Guest checkout</p>
            )}
            {order.customRequest ? (
              <p className="mt-1 text-sm">
                From custom request{" "}
                <Link href={`/admin/custom-orders/${order.customRequest.id}`} className="font-semibold underline underline-offset-4">
                  {order.customRequest.reference}
                </Link>
              </p>
            ) : null}
            <h3 className="mt-4 font-sans text-sm font-semibold">Deliver to</h3>
            <Address value={order.shippingAddress} />
            <h3 className="mt-4 font-sans text-sm font-semibold">Bill to</h3>
            <Address value={order.billingAddress} />
            {order.customerNote ? (
              <>
                <h3 className="mt-4 font-sans text-sm font-semibold">Customer note</h3>
                <p className="whitespace-pre-line text-sm text-ink-soft">{order.customerNote}</p>
              </>
            ) : null}
          </Panel>

          {closed ? null : (
            <Panel title="Update status" description="The customer is emailed on every change.">
              <AdminForm action={updateOrderStatusAction.bind(null, order.id)} submitLabel="Update order">
                <SelectField label="Status" name="status" defaultValue={order.status}>
                  {NEXT_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {humanize(status)}
                    </option>
                  ))}
                </SelectField>
                <TextField label="Carrier" name="carrier" defaultValue={shipment?.carrier ?? ""} maxLength={80} />
                <TextField label="Tracking number" name="trackingNumber" defaultValue={shipment?.trackingNumber ?? ""} maxLength={120} spellCheck={false} />
                <TextField label="Tracking link" name="trackingUrl" type="url" defaultValue={shipment?.trackingUrl ?? ""} placeholder="https://" />
                <TextAreaField label="Message to the customer (optional)" name="note" rows={3} maxLength={1000} />
              </AdminForm>
            </Panel>
          )}

          <Panel title="Internal note" description="Staff only. Customers never see this.">
            <AdminForm action={saveInternalNoteAction.bind(null, order.id)} submitLabel="Save note" size="sm" variant="outline">
              <TextAreaField label="Note" name="internalNote" defaultValue={order.internalNote ?? ""} rows={4} maxLength={4000} />
            </AdminForm>
          </Panel>

          {refundable > 0 && can(admin.role, "refunds") ? (
            <Panel
              title="Refund"
              description={
                order.paymentProvider === "stripe"
                  ? `Up to ${money(refundable)}. The money is sent back to the card through Stripe.`
                  : `Up to ${money(refundable)}. Bank transfers are not reversed from here: send the money back yourself first, then record it.`
              }
            >
              <AdminForm action={refundOrderAction.bind(null, order.id)} submitLabel="Refund" pendingLabel="Refunding…" variant="danger" size="sm">
                <TextField label={`Amount (${order.currency})`} name="amount" defaultValue={moneyInput(refundable)} inputMode="decimal" required />
                <Wrapped label="Reason (optional)">
                  <input name="note" maxLength={500} className="input" />
                </Wrapped>
                <ConfirmCheck label={order.paymentProvider === "stripe" ? "Refund this amount to the customer's card." : "I have already sent this amount back to the customer."} />
              </AdminForm>
            </Panel>
          ) : null}

          {canCancel ? (
            <Panel title="Cancel order" description="Releases reserved stock, pre-order places and the coupon use. It does not move money.">
              <AdminForm action={cancelOrderAction.bind(null, order.id)} submitLabel="Cancel order" pendingLabel="Cancelling…" variant="danger" size="sm">
                <Wrapped label="Reason shown to the customer (optional)">
                  <input name="note" maxLength={1000} className="input" />
                </Wrapped>
                <ConfirmCheck />
              </AdminForm>
            </Panel>
          ) : null}
        </div>
      </div>
    </>
  );
}
