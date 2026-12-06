import type { Metadata } from "next";
import Link from "next/link";
import { deleteShippingMethodAction, saveShippingMethodAction } from "@/actions/admin/store";
import { AdminForm } from "@/components/admin/admin-form";
import { ConfirmCheck, Empty, PageHeader, Panel, Table } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { CheckboxField, TextField } from "@/components/ui/field";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/services/settings";
import { formatMoney, moneyInput } from "@/lib/utils";

export const metadata: Metadata = { title: "Shipping" };

type Props = { searchParams: Promise<{ edit?: string }> };

export default async function AdminShippingPage({ searchParams }: Props) {
  await requireAdmin("shipping");
  const { edit } = await searchParams;
  const [settings, methods] = await Promise.all([getSettings(), db.shippingMethod.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] })]);
  const editing = edit ? methods.find((method) => method.id === edit) : undefined;
  const money = (amount: number) => formatMoney(amount, settings.currency, settings.locale);

  const fields = (
    <>
      <TextField label="Name" name="name" defaultValue={editing?.name} maxLength={80} required placeholder="Standard delivery" />
      <TextField label="Description shown at checkout" name="description" defaultValue={editing?.description ?? ""} maxLength={200} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label={`Price (${settings.currency})`} name="price" defaultValue={editing ? moneyInput(editing.price) : ""} inputMode="decimal" required hint="Enter 0 for free delivery." />
        <TextField label={`Free over (${settings.currency})`} name="freeOver" defaultValue={editing?.freeOver != null ? moneyInput(editing.freeOver) : ""} inputMode="decimal" hint="Empty = never free." />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField label="Fastest (days)" name="minDays" type="number" min={0} defaultValue={editing?.minDays ?? ""} />
        <TextField label="Slowest (days)" name="maxDays" type="number" min={0} defaultValue={editing?.maxDays ?? ""} />
        <TextField label="Order" name="sortOrder" type="number" min={0} defaultValue={editing?.sortOrder ?? methods.length} />
      </div>
      <CheckboxField label="Offer at checkout" name="isActive" defaultChecked={editing?.isActive ?? true} />
    </>
  );

  if (editing) {
    return (
      <>
        <p className="mb-3 text-sm">
          <Link href="/admin/shipping" className="underline underline-offset-4">
            All delivery methods
          </Link>
        </p>
        <PageHeader title={`Edit ${editing.name}`} />
        <div className="max-w-2xl space-y-6">
          <Panel>
            <AdminForm key={editing.id} action={saveShippingMethodAction.bind(null, editing.id)}>
              {fields}
            </AdminForm>
          </Panel>
          <Panel title="Delete method" description="Past orders keep the delivery method and price they were charged.">
            <AdminForm action={deleteShippingMethodAction.bind(null, editing.id)} submitLabel="Delete method" pendingLabel="Deleting…" variant="danger" size="sm">
              <ConfirmCheck />
            </AdminForm>
          </Panel>
        </div>
      </>
    );
  }

  const active = methods.filter((method) => method.isActive).length;
  return (
    <>
      <PageHeader title="Shipping" description="Delivery methods offered at checkout. Prices are flat per order; the server recalculates them when the order is placed." />
      {active === 0 ? (
        <p role="status" className="mb-6 rounded-sm border border-line bg-bone px-4 py-3 text-sm">
          No delivery method is active, so checkout cannot be completed. Add at least one with a rate you have confirmed with your carrier.
        </p>
      ) : null}
      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        {methods.length ? (
          <Table caption="Delivery methods" head={["Method", "Price", "Free over", "Estimate", "Status"]}>
            {methods.map((method) => (
              <tr key={method.id}>
                <td>
                  <Link href={`/admin/shipping?edit=${method.id}`} className="font-semibold underline underline-offset-4">
                    {method.name}
                  </Link>
                  {method.description ? <span className="block text-xs text-muted">{method.description}</span> : null}
                </td>
                <td className="whitespace-nowrap tabular-nums">{method.price ? money(method.price) : "Free"}</td>
                <td className="whitespace-nowrap tabular-nums">{method.freeOver != null ? money(method.freeOver) : "–"}</td>
                <td className="whitespace-nowrap">{method.minDays != null || method.maxDays != null ? `${method.minDays ?? "?"} to ${method.maxDays ?? "?"} days` : "–"}</td>
                <td>
                  <Badge tone={method.isActive ? "success" : "outline"}>{method.isActive ? "Offered" : "Off"}</Badge>
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <Empty>No delivery methods yet.</Empty>
        )}
        <Panel title="Add a delivery method">
          <AdminForm action={saveShippingMethodAction.bind(null, null)} submitLabel="Add method" resetOnSuccess>
            {fields}
          </AdminForm>
        </Panel>
      </div>
    </>
  );
}
