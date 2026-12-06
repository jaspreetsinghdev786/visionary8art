import type { Metadata } from "next";
import Link from "next/link";
import { deleteCouponAction, saveCouponAction } from "@/actions/admin/store";
import { AdminForm } from "@/components/admin/admin-form";
import { ConfirmCheck, Empty, PageHeader, Panel, Table } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { CheckboxField, SelectField, TextField } from "@/components/ui/field";
import { dateInput } from "@/lib/admin";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/services/settings";
import { formatDate, formatMoney, moneyInput } from "@/lib/utils";

export const metadata: Metadata = { title: "Coupons" };

type Props = { searchParams: Promise<{ edit?: string }> };

export default async function AdminCouponsPage({ searchParams }: Props) {
  await requireAdmin("coupons");
  const { edit } = await searchParams;
  const [settings, coupons] = await Promise.all([getSettings(), db.coupon.findMany({ orderBy: { createdAt: "desc" } })]);
  const editing = edit ? coupons.find((coupon) => coupon.id === edit) : undefined;
  const money = (amount: number) => formatMoney(amount, settings.currency, settings.locale);
  const now = new Date();

  const fields = (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Code" name="code" defaultValue={editing?.code} maxLength={40} required spellCheck={false} autoCapitalize="characters" hint="Letters, numbers and dashes. Shoppers type this at checkout." />
        <SelectField label="Type" name="type" defaultValue={editing?.type ?? "PERCENT"}>
          <option value="PERCENT">Percent off</option>
          <option value="FIXED">Fixed amount off</option>
          <option value="FREE_SHIPPING">Free delivery</option>
        </SelectField>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Value"
          name="value"
          defaultValue={editing ? (editing.type === "FIXED" ? moneyInput(editing.value) : editing.type === "PERCENT" ? editing.value : "") : ""}
          inputMode="decimal"
          hint={`Percent: 1 to 100. Fixed: an amount in ${settings.currency}. Leave empty for free delivery.`}
        />
        <TextField label={`Minimum order (${settings.currency})`} name="minSubtotal" defaultValue={editing?.minSubtotal ? moneyInput(editing.minSubtotal) : ""} inputMode="decimal" />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField label="Starts" name="startsAt" type="date" defaultValue={dateInput(editing?.startsAt)} />
        <TextField label="Ends" name="endsAt" type="date" defaultValue={dateInput(editing?.endsAt)} />
        <TextField label="Total uses allowed" name="maxUses" type="number" min={1} defaultValue={editing?.maxUses ?? ""} hint="Empty = unlimited." />
      </div>
      <TextField label="Internal description" name="description" defaultValue={editing?.description ?? ""} maxLength={200} />
      <CheckboxField label="Active" name="isActive" defaultChecked={editing?.isActive ?? true} />
    </>
  );

  if (editing) {
    return (
      <>
        <p className="mb-3 text-sm">
          <Link href="/admin/coupons" className="underline underline-offset-4">
            All coupons
          </Link>
        </p>
        <PageHeader title={`Edit ${editing.code}`} description={`Used ${editing.usedCount} time${editing.usedCount === 1 ? "" : "s"}.`} />
        <div className="max-w-2xl space-y-6">
          <Panel>
            <AdminForm key={editing.id} action={saveCouponAction.bind(null, editing.id)}>
              {fields}
            </AdminForm>
          </Panel>
          <Panel title="Delete coupon" description="Past orders keep the discount they were given.">
            <AdminForm action={deleteCouponAction.bind(null, editing.id)} submitLabel="Delete coupon" pendingLabel="Deleting…" variant="danger" size="sm">
              <ConfirmCheck />
            </AdminForm>
          </Panel>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Coupons" description="Discount codes are checked on the server at checkout, including dates, minimum order and use limits." />
      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        {coupons.length ? (
          <Table caption="Coupons" head={["Code", "Discount", "Used", "Window", "Status"]}>
            {coupons.map((coupon) => {
              const expired = coupon.endsAt != null && coupon.endsAt < now;
              const usedUp = coupon.maxUses != null && coupon.usedCount >= coupon.maxUses;
              return (
                <tr key={coupon.id}>
                  <td>
                    <Link href={`/admin/coupons?edit=${coupon.id}`} className="font-semibold underline underline-offset-4">
                      {coupon.code}
                    </Link>
                    {coupon.description ? <span className="block text-xs text-muted">{coupon.description}</span> : null}
                  </td>
                  <td className="whitespace-nowrap">
                    {coupon.type === "PERCENT" ? `${coupon.value}% off` : coupon.type === "FIXED" ? `${money(coupon.value)} off` : "Free delivery"}
                    {coupon.minSubtotal ? <span className="block text-xs text-muted">over {money(coupon.minSubtotal)}</span> : null}
                  </td>
                  <td className="tabular-nums">
                    {coupon.usedCount}
                    {coupon.maxUses != null ? ` / ${coupon.maxUses}` : ""}
                  </td>
                  <td className="whitespace-nowrap text-xs">
                    {coupon.startsAt ? formatDate(coupon.startsAt, settings.locale) : "Any time"} to {coupon.endsAt ? formatDate(coupon.endsAt, settings.locale) : "no end"}
                  </td>
                  <td>
                    <Badge tone={!coupon.isActive ? "outline" : expired || usedUp ? "danger" : "success"}>{!coupon.isActive ? "Off" : expired ? "Expired" : usedUp ? "Used up" : "Active"}</Badge>
                  </td>
                </tr>
              );
            })}
          </Table>
        ) : (
          <Empty>No coupons yet.</Empty>
        )}
        <Panel title="Add a coupon">
          <AdminForm action={saveCouponAction.bind(null, null)} submitLabel="Add coupon" resetOnSuccess>
            {fields}
          </AdminForm>
        </Panel>
      </div>
    </>
  );
}
