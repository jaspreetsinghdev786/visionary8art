import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  addDesignPreviewAction,
  deleteDesignPreviewAction,
  rejectRequestAction,
  reviewRequestAction,
  sendQuoteAction,
  sendRequestMessageAction,
  setRequestProductionAction,
} from "@/actions/admin/orders";
import { AdminForm } from "@/components/admin/admin-form";
import { ConfirmCheck, PageHeader, Panel } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { TextAreaField, TextField } from "@/components/ui/field";
import { dateInput } from "@/lib/admin";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/services/settings";
import { formatDate, formatDateTime, formatMoney, humanize, moneyInput } from "@/lib/utils";

export const metadata: Metadata = { title: "Custom order request" };

type Props = { params: Promise<{ id: string }> };

const tone = { SUBMITTED: "warn", IN_REVIEW: "warn", QUOTED: "brass", APPROVED: "success", REJECTED: "danger", PAID: "success", IN_PRODUCTION: "paper", COMPLETED: "success", CANCELLED: "danger" } as const;
const QUOTABLE = ["SUBMITTED", "IN_REVIEW", "QUOTED"];

export default async function AdminCustomOrderPage({ params }: Props) {
  await requireAdmin("customOrders");
  const { id } = await params;
  const [settings, request] = await Promise.all([
    getSettings(),
    db.customOrderRequest.findUnique({
      where: { id },
      include: {
        category: { select: { name: true } },
        product: { select: { id: true, name: true } },
        attachments: { orderBy: { createdAt: "asc" } },
        messages: { orderBy: { createdAt: "asc" }, include: { author: { select: { name: true } } } },
        order: { select: { id: true, number: true, status: true, paymentStatus: true } },
      },
    }),
  ]);
  if (!request) notFound();

  const references = request.attachments.filter((file) => file.kind === "REFERENCE");
  const previews = request.attachments.filter((file) => file.kind === "DESIGN_PREVIEW");
  const quotable = QUOTABLE.includes(request.status) && !request.order;
  const brief = [
    ["Category", request.category?.name],
    ["Based on", request.product?.name],
    ["Size", request.size],
    ["Colour", request.colour],
    ["Design", request.design],
    ["Occasion", request.occasion],
    ["Needed by", request.neededBy ? formatDate(request.neededBy, settings.locale) : null],
  ].filter((row): row is [string, string] => Boolean(row[1]));

  return (
    <>
      <p className="mb-3 text-sm">
        <Link href="/admin/custom-orders" className="underline underline-offset-4">
          All custom orders
        </Link>
      </p>
      <PageHeader title={request.reference} description={`Received ${formatDateTime(request.createdAt, settings.locale)}`}>
        <Badge tone={tone[request.status]}>{humanize(request.status)}</Badge>
        <ButtonLink href={`/custom-order/${request.accessToken}`} variant="outline" size="sm" target="_blank">
          Customer view
        </ButtonLink>
      </PageHeader>

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <Panel title="Brief">
            <p className="whitespace-pre-line text-ink-soft">{request.description}</p>
            {brief.length ? (
              <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
                {brief.map(([label, value]) => (
                  <div key={label} className="contents">
                    <dt className="text-muted">{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
            {references.length ? (
              <>
                <h3 className="mb-2 mt-5 font-sans text-sm font-semibold">Reference images from the customer</h3>
                <ul className="flex flex-wrap gap-3">
                  {references.map((file) => (
                    <li key={file.id}>
                      <a href={file.url} target="_blank" rel="noopener noreferrer" className="relative block size-28 overflow-hidden rounded-sm bg-bone">
                        <Image src={file.url} alt="Reference image, opens full size" fill sizes="112px" className="object-cover" unoptimized />
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </Panel>

          <Panel title="Design previews" description="Images you upload here appear on the customer's request page, and they are emailed that a preview is ready.">
            {previews.length ? (
              <ul className="mb-5 flex flex-wrap gap-4">
                {previews.map((file) => (
                  <li key={file.id} className="w-36">
                    <a href={file.url} target="_blank" rel="noopener noreferrer" className="relative block size-36 overflow-hidden rounded-sm bg-bone">
                      <Image src={file.url} alt="Design preview, opens full size" fill sizes="144px" className="object-cover" unoptimized />
                    </a>
                    <AdminForm action={deleteDesignPreviewAction.bind(null, file.id)} submitLabel="Remove" pendingLabel="Removing…" size="sm" variant="ghost" />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mb-4 text-sm text-muted">No previews yet.</p>
            )}
            <AdminForm action={addDesignPreviewAction.bind(null, request.id)} submitLabel="Upload preview" pendingLabel="Uploading…" size="sm" resetOnSuccess>
              <label className="block text-sm font-semibold">
                Images (JPG, PNG or WebP, up to 6)
                <input type="file" name="previews" accept="image/jpeg,image/png,image/webp" multiple required className="input mt-1.5 font-normal" />
              </label>
            </AdminForm>
          </Panel>

          <Panel title="Messages">
            {request.messages.length ? (
              <ol className="mb-5 space-y-3">
                {request.messages.map((message) => (
                  <li key={message.id} className={`rounded-sm border border-line p-3 text-sm ${message.fromAdmin ? "ml-8 bg-bone/60" : "mr-8"}`}>
                    <p className="text-xs text-muted">
                      {message.fromAdmin ? (message.author?.name ?? "Staff") : request.name} · {formatDateTime(message.createdAt, settings.locale)}
                    </p>
                    <p className="mt-1 whitespace-pre-line">{message.body}</p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mb-4 text-sm text-muted">No messages yet.</p>
            )}
            <AdminForm action={sendRequestMessageAction.bind(null, request.id)} submitLabel="Send message" pendingLabel="Sending…" size="sm" resetOnSuccess>
              <TextAreaField label="Message to the customer" name="body" rows={3} maxLength={2000} required />
            </AdminForm>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Customer">
            <p className="font-semibold">{request.name}</p>
            <p className="text-sm">
              <a href={`mailto:${request.email}`} className="underline underline-offset-4">
                {request.email}
              </a>
            </p>
            {request.phone ? <p className="text-sm text-ink-soft">{request.phone}</p> : null}
            {request.order ? (
              <p className="mt-3 text-sm">
                Order{" "}
                <Link href={`/admin/orders/${request.order.id}`} className="font-semibold underline underline-offset-4">
                  {request.order.number}
                </Link>{" "}
                · {humanize(request.order.status)} · {humanize(request.order.paymentStatus)}
              </p>
            ) : null}
            {request.rejectionReason ? (
              <p className="mt-3 text-sm">
                <span className="text-muted">Reason given: </span>
                {request.rejectionReason}
              </p>
            ) : null}
          </Panel>

          {request.status === "SUBMITTED" ? (
            <Panel title="Start review" description="Shows the customer that someone is looking at their request.">
              <AdminForm action={reviewRequestAction.bind(null, request.id)} submitLabel="Mark as in review" size="sm" variant="outline" />
            </Panel>
          ) : null}

          {quotable ? (
            <Panel
              title={request.status === "QUOTED" ? "Update the quote" : "Send a quote"}
              description="One all-in price, delivery included. The customer approves it by paying from their request page."
            >
              <AdminForm action={sendQuoteAction.bind(null, request.id)} submitLabel={request.status === "QUOTED" ? "Send updated quote" : "Send quote"} pendingLabel="Sending…">
                <TextField label={`Quote (${settings.currency})`} name="amount" defaultValue={request.quoteAmount != null ? moneyInput(request.quoteAmount) : ""} inputMode="decimal" required />
                <TextField label="Valid until (optional)" name="validUntil" type="date" defaultValue={dateInput(request.quoteValidUntil)} />
                <TextAreaField label="Note with the quote (optional)" name="note" defaultValue={request.quoteNote ?? ""} rows={3} maxLength={2000} hint="What is included, timing, anything the customer should know." />
              </AdminForm>
            </Panel>
          ) : request.quoteAmount != null ? (
            <Panel title="Quote">
              <p className="text-xl font-semibold tabular-nums">{formatMoney(request.quoteAmount, settings.currency, settings.locale)}</p>
              {request.quoteNote ? <p className="mt-2 whitespace-pre-line text-sm text-ink-soft">{request.quoteNote}</p> : null}
            </Panel>
          ) : null}

          {request.status === "PAID" ? (
            <Panel title="Production" description="The order is paid. Marking it emails the customer.">
              <AdminForm action={setRequestProductionAction.bind(null, request.id)} submitLabel="Start production" size="sm" />
            </Panel>
          ) : null}

          {quotable ? (
            <Panel title="Decline request">
              <AdminForm action={rejectRequestAction.bind(null, request.id)} submitLabel="Decline request" pendingLabel="Declining…" variant="danger" size="sm">
                <TextAreaField label="Reason sent to the customer" name="reason" rows={3} maxLength={1000} required />
                <ConfirmCheck label="Decline this request and email the customer." />
              </AdminForm>
            </Panel>
          ) : null}
        </div>
      </div>
    </>
  );
}
