import type { Metadata } from "next";
import { setSubscriberAction } from "@/actions/admin/store";
import { AdminForm } from "@/components/admin/admin-form";
import { Empty, FilterBar, PageHeader, Pager, Table } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/services/settings";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Newsletter" };

const PER_PAGE = 50;

type Props = { searchParams: Promise<{ q?: string; page?: string }> };

export default async function AdminNewsletterPage({ searchParams }: Props) {
  await requireAdmin("newsletter");
  const params = await searchParams;
  const q = params.q?.trim().slice(0, 80);
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const where = q ? { email: { contains: q, mode: "insensitive" as const } } : {};

  const [settings, total, subscribed, subscribers] = await Promise.all([
    getSettings(),
    db.newsletterSubscriber.count({ where }),
    db.newsletterSubscriber.count({ where: { isSubscribed: true } }),
    db.newsletterSubscriber.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PER_PAGE, take: PER_PAGE }),
  ]);

  return (
    <>
      <PageHeader title="Newsletter" description={`${subscribed} subscribed. The export contains subscribed addresses only; use it with your email tool and honour unsubscribes there too.`}>
        <ButtonLink href="/admin/newsletter/export" variant="outline" size="sm" prefetch={false}>
          Export CSV
        </ButtonLink>
      </PageHeader>
      <FilterBar>
        <div>
          <label htmlFor="q" className="label">
            Search
          </label>
          <input id="q" name="q" type="search" defaultValue={q} placeholder="Email" className="input w-64" />
        </div>
      </FilterBar>
      {subscribers.length ? (
        <Table caption="Newsletter subscribers" head={["Email", "Joined", "Source", "Status", "Actions"]}>
          {subscribers.map((subscriber) => (
            <tr key={subscriber.id}>
              <td className="break-all">{subscriber.email}</td>
              <td className="whitespace-nowrap">{formatDate(subscriber.createdAt, settings.locale)}</td>
              <td>{subscriber.source ?? "–"}</td>
              <td>
                <Badge tone={subscriber.isSubscribed ? "success" : "outline"}>{subscriber.isSubscribed ? "Subscribed" : "Unsubscribed"}</Badge>
              </td>
              <td>
                <span className="flex flex-wrap gap-2">
                  {subscriber.isSubscribed ? (
                    <AdminForm action={setSubscriberAction.bind(null, subscriber.id)} submitLabel="Unsubscribe" size="sm" variant="outline" className="space-y-0">
                      <input type="hidden" name="intent" value="unsubscribe" />
                    </AdminForm>
                  ) : null}
                  <AdminForm action={setSubscriberAction.bind(null, subscriber.id)} submitLabel="Remove" pendingLabel="Removing…" size="sm" variant="ghost" className="space-y-0">
                    <input type="hidden" name="intent" value="delete" />
                  </AdminForm>
                </span>
              </td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty>No subscribers match.</Empty>
      )}
      <Pager page={page} pages={Math.ceil(total / PER_PAGE)} href={(target) => `/admin/newsletter?${new URLSearchParams({ ...(q ? { q } : {}), page: String(target) })}`} />
    </>
  );
}
