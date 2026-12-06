import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { acceptQuoteAction } from "@/actions/checkout";
import { declineQuoteAction } from "@/actions/custom-order";
import { ActionButton } from "@/components/ui/action-button";
import { Badge } from "@/components/ui/badge";
import { CheckoutForm } from "@/components/store/checkout-form";
import { RequestMessageForm } from "@/components/store/custom-order-forms";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { paymentMethods } from "@/services/payments";
import { getSettings } from "@/services/settings";
import { formatDate, formatDateTime, formatMoney, humanize } from "@/lib/utils";

// The URL holds the request's access token: keep it out of search engines and out of Referer headers.
export const metadata: Metadata = { title: "Your custom order request", robots: { index: false, follow: false }, referrer: "no-referrer" };

type Props = { params: Promise<{ token: string }>; searchParams: Promise<{ sent?: string }> };

const tone = { SUBMITTED: "warn", IN_REVIEW: "warn", QUOTED: "brass", APPROVED: "success", REJECTED: "danger", PAID: "success", IN_PRODUCTION: "paper", COMPLETED: "success", CANCELLED: "danger" } as const;

const explain: Record<string, string> = {
  SUBMITTED: "We have your request and will review it.",
  IN_REVIEW: "We are reviewing your request.",
  QUOTED: "Your quote is ready. Approve it below to place the order.",
  APPROVED: "You approved the quote. Complete payment on the order page.",
  REJECTED: "We are not able to take this request on.",
  PAID: "Payment received. Your piece is queued for production.",
  IN_PRODUCTION: "Your piece is being made.",
  COMPLETED: "This request is complete.",
  CANCELLED: "This request was cancelled.",
};

export default async function CustomRequestPage({ params, searchParams }: Props) {
  const [{ token }, { sent }] = await Promise.all([params, searchParams]);
  const request = await db.customOrderRequest.findUnique({
    where: { accessToken: token },
    include: {
      attachments: { orderBy: { createdAt: "asc" } },
      messages: { orderBy: { createdAt: "asc" } },
      order: { select: { accessToken: true, number: true } },
      category: { select: { name: true } },
      product: { select: { name: true, slug: true } },
    },
  });
  if (!request) notFound();

  const [settings, user] = await Promise.all([getSettings(), getUser()]);
  const references = request.attachments.filter((file) => file.kind === "REFERENCE");
  const previews = request.attachments.filter((file) => file.kind === "DESIGN_PREVIEW");
  const expired = request.quoteValidUntil != null && request.quoteValidUntil < new Date();
  const canPay = request.status === "QUOTED" && request.quoteAmount != null && !expired && !request.order;
  const payments = paymentMethods(settings);
  const open = !["CANCELLED", "COMPLETED", "REJECTED"].includes(request.status);

  const details = [
    { label: "About", value: request.product?.name ?? request.category?.name ?? null },
    { label: "Size", value: request.size },
    { label: "Colours", value: request.colour },
    { label: "Design notes", value: request.design },
    { label: "Occasion", value: request.occasion },
    { label: "Needed by", value: request.neededBy ? formatDate(request.neededBy, settings.locale) : null },
  ].filter((row) => row.value);

  return (
    <div className="container-page max-w-4xl space-y-12 py-10 lg:py-14">
      <header>
        <p className="eyebrow">Custom order request {request.reference}</p>
        <h1 className="mt-2 text-4xl md:text-5xl">{humanize(request.status)}</h1>
        <p className="mt-3 flex flex-wrap items-center gap-2 text-ink-soft">
          <Badge tone={tone[request.status]}>{humanize(request.status)}</Badge>
          {explain[request.status]}
        </p>
        {sent ? (
          <p className="mt-4 rounded-sm border border-success/30 bg-success/8 px-4 py-3 text-sm font-medium text-success" role="status">
            Request sent. Keep this page&apos;s link: it is how you follow your request. We also emailed it to {request.email}.
          </p>
        ) : null}
      </header>

      {request.status === "REJECTED" && request.rejectionReason ? (
        <p className="rounded-sm border border-line bg-card p-5 text-ink-soft">{request.rejectionReason}</p>
      ) : null}

      {request.order ? (
        <p>
          <Link href={`/orders/${request.order.accessToken}`} className="font-semibold underline decoration-brass underline-offset-4">
            View order {request.order.number}
          </Link>
        </p>
      ) : null}

      {previews.length ? (
        <section aria-labelledby="previews-title">
          <h2 id="previews-title" className="text-2xl">
            Design previews
          </h2>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2">
            {previews.map((file, index) => (
              <li key={file.id}>
                <a href={file.url} target="_blank" rel="noopener noreferrer" className="relative block aspect-[4/3] overflow-hidden rounded-sm bg-bone">
                  <Image src={file.url} alt={`Design preview ${index + 1}`} fill sizes="(min-width: 640px) 28rem, 100vw" className="object-contain" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {request.quoteAmount != null ? (
        <section aria-labelledby="quote-title" className="rounded-sm border border-line bg-card p-6">
          <h2 id="quote-title" className="text-2xl">
            Quote
          </h2>
          <p className="mt-2 text-3xl font-semibold tabular-nums">{formatMoney(request.quoteAmount, settings.currency, settings.locale)}</p>
          <p className="text-sm text-muted">
            Includes delivery.
            {request.quoteValidUntil ? ` Valid until ${formatDate(request.quoteValidUntil, settings.locale)}.` : ""}
          </p>
          {request.quoteNote ? <p className="mt-3 whitespace-pre-line text-ink-soft">{request.quoteNote}</p> : null}
          {request.status === "QUOTED" && expired ? <p className="mt-3 font-medium text-danger">This quote has expired. Send us a message to ask for a new one.</p> : null}
          {request.status === "QUOTED" && !expired ? (
            <div className="mt-4">
              <ActionButton action={declineQuoteAction.bind(null, token)} label="Decline this quote" pendingLabel="Declining…" variant="outline" size="sm" />
            </div>
          ) : null}
        </section>
      ) : null}

      {canPay ? (
        <section aria-labelledby="approve-title">
          <h2 id="approve-title" className="text-3xl">
            Approve and pay
          </h2>
          <div className="mt-6">
            {payments.length ? (
              <CheckoutForm
                action={acceptQuoteAction.bind(null, token)}
                email={request.email}
                address={{ fullName: request.name, phone: request.phone }}
                signedIn={Boolean(user)}
                shippingMethods={[]}
                paymentMethods={payments}
                totals={{ subtotal: request.quoteAmount!, discount: 0, giftWrap: 0, balanceLater: 0, freeShipping: true }}
                currency={settings.currency}
                locale={settings.locale}
                submitLabel="Approve quote and pay"
              />
            ) : (
              <p className="rounded-sm border border-line bg-card p-5 text-ink-soft">Online payment is not set up for this store yet. Reply below and we will arrange payment with you.</p>
            )}
          </div>
        </section>
      ) : null}

      <section aria-labelledby="brief-title">
        <h2 id="brief-title" className="text-2xl">
          Your brief
        </h2>
        <p className="mt-3 whitespace-pre-line text-ink-soft">{request.description}</p>
        {details.length ? (
          <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
            {details.map((row) => (
              <div key={row.label} className="contents">
                <dt className="text-muted">{row.label}</dt>
                <dd>{row.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {references.length ? (
          <ul className="mt-4 flex flex-wrap gap-3" aria-label="Reference photos">
            {references.map((file, index) => (
              <li key={file.id}>
                <a href={file.url} target="_blank" rel="noopener noreferrer" className="relative block size-24 overflow-hidden rounded-sm bg-bone">
                  <Image src={file.url} alt={`Reference photo ${index + 1}`} fill sizes="96px" className="object-cover" />
                </a>
              </li>
            ))}
          </ul>
        ) : null}
        <p className="mt-4 text-sm text-muted">Sent {formatDateTime(request.createdAt, settings.locale)}</p>
      </section>

      <section aria-labelledby="messages-title">
        <h2 id="messages-title" className="text-2xl">
          Messages
        </h2>
        {request.messages.length ? (
          <ol className="mt-4 space-y-3">
            {request.messages.map((message) => (
              <li key={message.id} className={`max-w-[85%] rounded-sm border p-4 ${message.fromAdmin ? "border-line bg-card" : "ml-auto border-ink/15 bg-bone"}`}>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
                  {message.fromAdmin ? settings.storeName : "You"} · {formatDateTime(message.createdAt, settings.locale)}
                </p>
                <p className="mt-1 whitespace-pre-line">{message.body}</p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-2 text-ink-soft">No messages yet.</p>
        )}
        {open ? (
          <div className="mt-6">
            <RequestMessageForm token={token} />
          </div>
        ) : null}
      </section>
    </div>
  );
}
