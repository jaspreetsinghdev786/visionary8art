import type { Metadata } from "next";
import Link from "next/link";
import { addTaskAction, deleteTaskAction, toggleTaskAction } from "@/actions/admin/tasks";
import { AdminForm } from "@/components/admin/admin-form";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { TextAreaField, TextField } from "@/components/ui/field";
import { Empty, PageHeader, Panel, Stat, Table } from "@/components/admin/ui";
import { paymentTone, statusTone } from "@/components/store/order-view";
import { db } from "@/lib/db";
import { can, requireAdmin } from "@/lib/auth";
import { getSettings } from "@/services/settings";
import { formatDate, formatMoney, humanize } from "@/lib/utils";

export const metadata: Metadata = { title: "Overview" };

const DAYS = 14;
const DAY_MS = 86_400_000;
const OPEN_STATUSES = ["PENDING", "CONFIRMED", "PROCESSING", "CUSTOMIZATION_IN_PROGRESS", "READY_TO_SHIP"] as const;

export default async function AdminOverviewPage() {
  const user = await requireAdmin("dashboard");
  const settings = await getSettings();
  const money = (amount: number) => formatMoney(amount, settings.currency, settings.locale);

  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - (DAYS - 1));
  const month = new Date();
  month.setUTCDate(month.getUTCDate() - 30);

  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * DAY_MS);

  const [payments, ordersMonth, toFulfil, awaitingPayment, openPreorders, newRequests, pendingReviews, stock, recent, productCount, unpriced, tasks, waiting, balanceDue] = await Promise.all([
    db.payment.findMany({ where: { state: "SUCCEEDED", updatedAt: { gte: month } }, select: { amount: true, kind: true, updatedAt: true } }),
    db.order.count({ where: { placedAt: { gte: month } } }),
    db.order.count({ where: { status: { in: ["CONFIRMED", "PROCESSING", "CUSTOMIZATION_IN_PROGRESS", "READY_TO_SHIP"] } } }),
    db.payment.count({ where: { state: "PENDING", provider: "bank_transfer" } }),
    db.preOrder.count({ where: { status: { in: ["CONFIRMED", "IN_PRODUCTION", "READY", "BALANCE_DUE"] } } }),
    db.customOrderRequest.count({ where: { status: { in: ["SUBMITTED", "IN_REVIEW"] } } }),
    db.review.count({ where: { status: "PENDING" } }),
    db.inventory.findMany({ where: { isTracked: true }, select: { quantity: true, lowStockThreshold: true } }),
    db.order.findMany({ orderBy: { placedAt: "desc" }, take: 8, select: { id: true, number: true, customerName: true, placedAt: true, status: true, paymentStatus: true, total: true, currency: true } }),
    db.product.count({ where: { status: "PUBLISHED" } }),
    db.product.count({ where: { status: "PUBLISHED", price: null } }),
    // Open tasks, plus the ones ticked off in the last week so a mistaken tick can be undone.
    db.adminTask.findMany({
      where: { OR: [{ doneAt: null }, { doneAt: { gte: weekAgo } }] },
      orderBy: [{ dueAt: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
      take: 60,
      select: { id: true, title: true, note: true, dueAt: true, doneAt: true, createdBy: { select: { name: true } } },
    }),
    db.order.findMany({
      where: { status: { in: [...OPEN_STATUSES] } },
      orderBy: { placedAt: "asc" },
      take: 8,
      select: { id: true, number: true, customerName: true, placedAt: true, status: true, paymentStatus: true, total: true, currency: true },
    }),
    db.preOrder.count({ where: { status: "BALANCE_DUE" } }),
  ]);

  const age = (date: Date) => Math.floor((now.getTime() - date.getTime()) / DAY_MS);
  const today = now.toISOString().slice(0, 10);
  const openTasks = tasks.filter((task) => !task.doneAt);
  const doneTasks = tasks.filter((task) => task.doneAt);
  const overdue = openTasks.filter((task) => task.dueAt && task.dueAt.toISOString().slice(0, 10) < today).length;
  const dueToday = openTasks.filter((task) => task.dueAt && task.dueAt.toISOString().slice(0, 10) === today).length;
  const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

  const net = (rows: typeof payments) => rows.reduce((sum, row) => sum + (row.kind === "REFUND" ? -row.amount : row.amount), 0);
  const lowStock = stock.filter((row) => row.quantity <= row.lowStockThreshold).length;

  // Reminder notes worked out from live data, most urgent first. Nothing here is stored.
  const oldest = waiting[0];
  const reminders = [
    overdue ? { tone: "danger" as const, text: `${plural(overdue, "task is", "tasks are")} overdue`, href: "#tasks" } : null,
    oldest && age(oldest.placedAt) >= 3 ? { tone: "danger" as const, text: `Order ${oldest.number} has been open for ${age(oldest.placedAt)} days`, href: `/admin/orders/${oldest.id}` } : null,
    awaitingPayment ? { tone: "warn" as const, text: `${plural(awaitingPayment, "bank transfer is", "bank transfers are")} waiting for you to confirm the money arrived`, href: "/admin/orders?payment=PENDING" } : null,
    toFulfil ? { tone: "warn" as const, text: `${plural(toFulfil, "order is", "orders are")} paid and waiting to be made or shipped`, href: "/admin/orders?status=open" } : null,
    balanceDue ? { tone: "warn" as const, text: `${plural(balanceDue, "pre-order has", "pre-orders have")} a balance still to collect`, href: "/admin/preorders" } : null,
    newRequests ? { tone: "warn" as const, text: `${plural(newRequests, "custom request needs", "custom requests need")} a reply or a quote`, href: "/admin/custom-orders" } : null,
    dueToday ? { tone: "paper" as const, text: `${plural(dueToday, "task is", "tasks are")} due today`, href: "#tasks" } : null,
    lowStock ? { tone: "paper" as const, text: `${plural(lowStock, "item is", "items are")} low or out of stock`, href: "/admin/inventory?low=1" } : null,
    pendingReviews ? { tone: "paper" as const, text: `${plural(pendingReviews, "review is", "reviews are")} waiting for approval`, href: "/admin/reviews" } : null,
  ].filter((item) => item !== null);

  const days = Array.from({ length: DAYS }, (_, index) => {
    const day = new Date(start);
    day.setUTCDate(start.getUTCDate() + index);
    const key = day.toISOString().slice(0, 10);
    return { key, day, total: net(payments.filter((row) => row.updatedAt.toISOString().slice(0, 10) === key)) };
  });
  const peak = Math.max(1, ...days.map((day) => day.total));

  return (
    <>
      <PageHeader title={`Hello, ${user.name.split(" ")[0]}`} description="What needs attention today, and how the last 30 days went.">
        <Link href="/admin/orders?status=open" className={buttonStyles({ variant: "outline", size: "sm" })}>
          Open orders
        </Link>
        <Link href="/admin/orders/export" className={buttonStyles({ variant: "outline", size: "sm" })}>
          Export orders (CSV)
        </Link>
        {can(user.role, "catalog") ? (
          <Link href="/admin/products/new" className={buttonStyles({ size: "sm" })}>
            Add product
          </Link>
        ) : null}
      </PageHeader>

      <div className="mb-8 grid gap-6 xl:grid-cols-2">
        <Panel title="Reminders for today" description="Worked out from your orders, stock and tasks each time this page opens.">
          {reminders.length ? (
            <ul className="divide-y divide-line">
              {reminders.map((reminder) => (
                <li key={reminder.text}>
                  <Link href={reminder.href} className="group flex items-center gap-3 py-2.5 text-sm">
                    <Badge tone={reminder.tone}>{reminder.tone === "danger" ? "Urgent" : reminder.tone === "warn" ? "To do" : "Note"}</Badge>
                    <span className="flex-1 group-hover:underline">{reminder.text}</span>
                    <span aria-hidden="true" className="text-muted">
                      &rarr;
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">Nothing is waiting on you right now.</p>
          )}
        </Panel>

        <Panel id="tasks" title="Tasks and reminder notes" description="Your own to-do list. Everyone on the staff sees the same list." className="scroll-mt-24">
          {openTasks.length ? (
            <ul className="mb-5 divide-y divide-line">
              {openTasks.map((task) => {
                const due = task.dueAt ? task.dueAt.toISOString().slice(0, 10) : null;
                return (
                  <li key={task.id} className="flex flex-wrap items-start gap-x-3 gap-y-2 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{task.title}</p>
                      {task.note ? <p className="mt-0.5 whitespace-pre-line text-sm text-ink-soft">{task.note}</p> : null}
                      <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                        {due ? (
                          <Badge tone={due < today ? "danger" : due === today ? "warn" : "paper"}>
                            {due < today ? "Overdue: " : due === today ? "Today: " : "Due "}
                            {formatDate(task.dueAt!, settings.locale)}
                          </Badge>
                        ) : null}
                        {task.createdBy ? <span>Added by {task.createdBy.name}</span> : null}
                      </p>
                    </div>
                    <AdminForm action={toggleTaskAction.bind(null, task.id)} submitLabel="Done" pendingLabel="Saving…" variant="outline" size="sm" />
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mb-5 text-sm text-muted">No open tasks. Add the first one below.</p>
          )}

          <AdminForm action={addTaskAction} submitLabel="Add task" pendingLabel="Adding…" resetOnSuccess>
            <div className="grid gap-4 sm:grid-cols-[1fr_11rem]">
              <TextField label="Task" name="title" maxLength={140} required placeholder="For example: call the framer about order V8A-…" />
              <TextField label="Due date" name="dueAt" type="date" min={today} />
            </div>
            <TextAreaField label="Note" name="note" rows={2} maxLength={1000} />
          </AdminForm>

          {doneTasks.length ? (
            <details className="mt-5 border-t border-line pt-4 text-sm">
              <summary className="cursor-pointer font-semibold">Done in the last 7 days ({doneTasks.length})</summary>
              <ul className="mt-2 divide-y divide-line">
                {doneTasks.map((task) => (
                  <li key={task.id} className="flex flex-wrap items-center gap-3 py-2">
                    <span className="flex-1 text-muted line-through">{task.title}</span>
                    <AdminForm action={toggleTaskAction.bind(null, task.id)} submitLabel="Reopen" pendingLabel="Saving…" variant="link" size="sm" />
                    <AdminForm action={deleteTaskAction.bind(null, task.id)} submitLabel="Delete" pendingLabel="Deleting…" variant="link" size="sm" />
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </Panel>
      </div>

      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <li>
          <Stat label="Payments received, 30 days" value={money(net(payments))} hint="Net of refunds" />
        </li>
        <li>
          <Stat label="Orders placed, 30 days" value={ordersMonth} href="/admin/orders" />
        </li>
        <li>
          <Stat label="Orders to fulfil" value={toFulfil} href="/admin/orders?status=open" />
        </li>
        <li>
          <Stat label="Bank transfers to confirm" value={awaitingPayment} href="/admin/orders?payment=PENDING" />
        </li>
        <li>
          <Stat label="Open pre-orders" value={openPreorders} href="/admin/preorders" />
        </li>
        <li>
          <Stat label="Custom requests waiting" value={newRequests} href="/admin/custom-orders" />
        </li>
        {/* Pieces are made after an order arrives. This only appears if stock tracking is switched on for something. */}
        {stock.length ? (
          <li>
            <Stat label="Low or out of stock" value={lowStock} href="/admin/inventory?low=1" />
          </li>
        ) : null}
        <li>
          <Stat label="Reviews to moderate" value={pendingReviews} href="/admin/reviews" />
        </li>
      </ul>

      {unpriced && can(user.role, "catalog") ? (
        <p className="mt-6 rounded-md border border-brass/40 bg-brass/8 px-4 py-3 text-sm">
          {unpriced} of {productCount} published products have no price, so the shop shows them as &ldquo;Price on request&rdquo;.{" "}
          <Link href="/admin/products?price=none" className="font-semibold underline underline-offset-4">
            Set prices
          </Link>
        </p>
      ) : null}

      <section aria-labelledby="waiting-orders" className="mt-8">
        <h2 id="waiting-orders" className="mb-1 font-sans text-lg font-semibold tracking-normal">
          Orders waiting longest
        </h2>
        <p className="mb-3 text-sm text-muted">Open orders, oldest first, so nothing is forgotten.</p>
        {waiting.length ? (
          <Table caption="Open orders, oldest first" head={["Order", "Customer", "Waiting", "Status", "Total"]}>
            {waiting.map((order) => (
              <tr key={order.id}>
                <td>
                  <Link href={`/admin/orders/${order.id}`} className="font-semibold underline underline-offset-4">
                    {order.number}
                  </Link>
                </td>
                <td>{order.customerName}</td>
                <td className="whitespace-nowrap">
                  <Badge tone={age(order.placedAt) >= 3 ? "danger" : age(order.placedAt) >= 1 ? "warn" : "paper"}>
                    {age(order.placedAt) === 0 ? "Today" : plural(age(order.placedAt), "day", "days")}
                  </Badge>
                </td>
                <td>
                  <span className="flex flex-wrap gap-1">
                    <Badge tone={statusTone[order.status]}>{humanize(order.status)}</Badge>
                    <Badge tone={paymentTone[order.paymentStatus]}>{humanize(order.paymentStatus)}</Badge>
                  </span>
                </td>
                <td className="whitespace-nowrap tabular-nums">{formatMoney(order.total, order.currency, settings.locale)}</td>
              </tr>
            ))}
          </Table>
        ) : (
          <Empty>No open orders. You are all caught up.</Empty>
        )}
      </section>

      <div className="mt-8 grid gap-6 xl:grid-cols-[1fr_1.4fr]">
        <Panel title={`Payments received, last ${DAYS} days`} description="Each bar is one day, net of refunds.">
          <table className="w-full text-sm">
            <caption className="visually-hidden">Payments received per day</caption>
            <thead className="visually-hidden">
              <tr>
                <th scope="col">Day</th>
                <th scope="col">Amount</th>
              </tr>
            </thead>
            <tbody>
              {days.map((day) => (
                <tr key={day.key}>
                  <th scope="row" className="w-24 py-1 pr-3 text-left font-normal text-muted">
                    {new Intl.DateTimeFormat(settings.locale, { month: "short", day: "numeric", timeZone: "UTC" }).format(day.day)}
                  </th>
                  <td className="py-1">
                    <span className="flex items-center gap-2">
                      <span className="block h-3 rounded-sm bg-brass" style={{ width: `${Math.max(0, (day.total / peak) * 100) * 0.7}%`, minWidth: day.total > 0 ? "2px" : 0 }} aria-hidden="true" />
                      <span className="tabular-nums text-ink-soft">{day.total ? money(day.total) : "–"}</span>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>

        <section aria-labelledby="recent-orders">
          <h2 id="recent-orders" className="mb-3 font-sans text-lg font-semibold tracking-normal">
            Latest orders
          </h2>
          {recent.length ? (
            <Table caption="Latest orders" head={["Order", "Customer", "Placed", "Status", "Total"]}>
              {recent.map((order) => (
                <tr key={order.id}>
                  <td>
                    <Link href={`/admin/orders/${order.id}`} className="font-semibold underline underline-offset-4">
                      {order.number}
                    </Link>
                  </td>
                  <td>{order.customerName}</td>
                  <td className="whitespace-nowrap">{formatDate(order.placedAt, settings.locale)}</td>
                  <td>
                    <span className="flex flex-wrap gap-1">
                      <Badge tone={statusTone[order.status]}>{humanize(order.status)}</Badge>
                      <Badge tone={paymentTone[order.paymentStatus]}>{humanize(order.paymentStatus)}</Badge>
                    </span>
                  </td>
                  <td className="whitespace-nowrap tabular-nums">{formatMoney(order.total, order.currency, settings.locale)}</td>
                </tr>
              ))}
            </Table>
          ) : (
            <Empty>No orders yet.</Empty>
          )}
        </section>
      </div>
    </>
  );
}
