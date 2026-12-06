import type { Metadata } from "next";
import Link from "next/link";
import { moderateReviewAction } from "@/actions/admin/store";
import { AdminForm } from "@/components/admin/admin-form";
import { ConfirmCheck, Empty, FilterBar, PageHeader } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/services/settings";
import { formatDate, humanize } from "@/lib/utils";

export const metadata: Metadata = { title: "Reviews" };

const STATUSES = ["PENDING", "APPROVED", "REJECTED"] as const;
const tone = { PENDING: "warn", APPROVED: "success", REJECTED: "danger" } as const;

type Props = { searchParams: Promise<{ status?: string }> };

export default async function AdminReviewsPage({ searchParams }: Props) {
  await requireAdmin("reviews");
  const params = await searchParams;
  const status = params.status === "all" ? undefined : (STATUSES.find((candidate) => candidate === params.status) ?? "PENDING");
  const [settings, reviews] = await Promise.all([
    getSettings(),
    db.review.findMany({ where: status ? { status } : {}, orderBy: { createdAt: "desc" }, take: 100, include: { product: { select: { id: true, name: true } } } }),
  ]);

  return (
    <>
      <PageHeader title="Reviews" description="Only approved reviews appear in the shop. “Verified” means the author has a paid order containing the product." />
      <FilterBar>
        <div>
          <label htmlFor="status" className="label">
            Show
          </label>
          <select id="status" name="status" defaultValue={params.status ?? "PENDING"} className="input">
            <option value="PENDING">Waiting for moderation</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
            <option value="all">All</option>
          </select>
        </div>
      </FilterBar>

      {reviews.length ? (
        <ul className="space-y-4">
          {reviews.map((review) => (
            <li key={review.id} className="rounded-md border border-line bg-card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">
                    <span aria-hidden="true" className="text-brass">
                      {"★".repeat(review.rating)}
                      <span className="text-line">{"★".repeat(5 - review.rating)}</span>
                    </span>
                    <span className="visually-hidden">{review.rating} out of 5 stars.</span> {review.title}
                  </p>
                  <p className="text-sm text-muted">
                    {review.authorName} on{" "}
                    <Link href={`/admin/products/${review.product.id}`} className="underline underline-offset-4">
                      {review.product.name}
                    </Link>{" "}
                    · {formatDate(review.createdAt, settings.locale)}
                  </p>
                </div>
                <span className="flex gap-1">
                  {review.isVerified ? <Badge tone="brass">Verified</Badge> : null}
                  <Badge tone={tone[review.status]}>{humanize(review.status)}</Badge>
                </span>
              </div>
              <p className="mt-3 whitespace-pre-line text-ink-soft">{review.body}</p>
              <div className="mt-4 flex flex-wrap items-start gap-3">
                {review.status !== "APPROVED" ? (
                  <AdminForm action={moderateReviewAction.bind(null, review.id)} submitLabel="Approve" size="sm" className="space-y-0">
                    <input type="hidden" name="intent" value="APPROVED" />
                  </AdminForm>
                ) : null}
                {review.status !== "REJECTED" ? (
                  <AdminForm action={moderateReviewAction.bind(null, review.id)} submitLabel="Reject" size="sm" variant="outline" className="space-y-0">
                    <input type="hidden" name="intent" value="REJECTED" />
                  </AdminForm>
                ) : null}
                <details className="text-sm">
                  <summary className="flex min-h-10 cursor-pointer items-center text-muted">Delete</summary>
                  <AdminForm action={moderateReviewAction.bind(null, review.id)} submitLabel="Delete review" pendingLabel="Deleting…" size="sm" variant="danger" className="mt-2 space-y-2">
                    <input type="hidden" name="intent" value="delete" />
                    <ConfirmCheck />
                  </AdminForm>
                </details>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>No reviews to show.</Empty>
      )}
    </>
  );
}
