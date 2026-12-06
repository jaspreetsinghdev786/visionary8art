import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/services/settings";
import { formatDate, formatMoney, humanize } from "@/lib/utils";

export const metadata: Metadata = { title: "Custom requests" };

const tone = { SUBMITTED: "warn", IN_REVIEW: "warn", QUOTED: "brass", APPROVED: "success", REJECTED: "danger", PAID: "success", IN_PRODUCTION: "paper", COMPLETED: "success", CANCELLED: "danger" } as const;

export default async function RequestsPage() {
  const user = await requireUser("/account/requests");
  const [settings, requests] = await Promise.all([
    getSettings(),
    db.customOrderRequest.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      select: { id: true, reference: true, accessToken: true, status: true, description: true, quoteAmount: true, createdAt: true },
    }),
  ]);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-4xl md:text-5xl">Custom requests</h1>
        <ButtonLink href="/custom-order" variant="outline">
          New request
        </ButtonLink>
      </div>
      {requests.length ? (
        <ul className="mt-8 divide-y divide-line border-y border-line">
          {requests.map((request) => (
            <li key={request.id}>
              <Link href={`/custom-order/${request.accessToken}`} className="flex flex-wrap items-center justify-between gap-3 py-4 hover:bg-ink/3">
                <span className="min-w-0 flex-1 basis-64">
                  <span className="block font-semibold">{request.reference}</span>
                  <span className="block truncate text-sm text-muted">
                    {formatDate(request.createdAt, settings.locale)} · {request.description}
                  </span>
                </span>
                <span className="flex flex-wrap items-center gap-2">
                  <Badge tone={tone[request.status]}>{humanize(request.status)}</Badge>
                  {request.quoteAmount != null ? <span className="font-semibold tabular-nums">{formatMoney(request.quoteAmount, settings.currency, settings.locale)}</span> : null}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-8 rounded-sm border border-line bg-card p-8 text-ink-soft">No custom requests yet. Requests you send while signed in appear here.</p>
      )}
    </div>
  );
}
