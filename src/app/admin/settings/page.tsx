import type { Metadata } from "next";
import { saveSettingsAction } from "@/actions/admin/store";
import { AdminForm } from "@/components/admin/admin-form";
import { PageHeader, Panel } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { CheckboxField, TextAreaField, TextField } from "@/components/ui/field";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/services/settings";
import { moneyInput } from "@/lib/utils";

export const metadata: Metadata = { title: "Settings and payments" };

function Ready({ ok, label }: { ok: boolean; label: string }) {
  return (
    <li className="flex items-center justify-between gap-3">
      <span>{label}</span>
      <Badge tone={ok ? "success" : "warn"}>{ok ? "Set" : "Missing"}</Badge>
    </li>
  );
}

export default async function AdminSettingsPage() {
  await requireAdmin("settings");
  const [settings, orderCount] = await Promise.all([getSettings(), db.order.count()]);
  // Only whether each secret exists is read. The values stay in the hosting environment.
  const env = {
    stripeKey: Boolean(process.env.STRIPE_SECRET_KEY),
    stripeWebhook: Boolean(process.env.STRIPE_WEBHOOK_SECRET),
    email: Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM),
    storage: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
    siteUrl: Boolean(process.env.NEXT_PUBLIC_SITE_URL),
  };

  return (
    <>
      <PageHeader title="Settings and payments" description="Store details, how customers can pay, and gift packaging." />
      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Panel>
          <AdminForm action={saveSettingsAction} submitLabel="Save settings">
            <h2 className="font-sans text-lg font-semibold tracking-normal">Store</h2>
            <TextField label="Store name" name="storeName" defaultValue={settings.storeName} maxLength={80} required />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                label="Currency (ISO code)"
                name="currency"
                defaultValue={settings.currency}
                maxLength={3}
                required
                spellCheck={false}
                readOnly={orderCount > 0}
                hint={orderCount > 0 ? "Locked: orders already exist in this currency." : "For example CAD, USD, NZD. It cannot be changed after the first order."}
              />
              <TextField label="Locale" name="locale" defaultValue={settings.locale} required spellCheck={false} hint="Controls number and date formats, for example en-CA." />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Support email" name="supportEmail" type="email" defaultValue={settings.supportEmail ?? ""} spellCheck={false} />
              <TextField label="Support phone" name="supportPhone" type="tel" defaultValue={settings.supportPhone ?? ""} />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <TextField label="Instagram handle" name="instagramHandle" defaultValue={settings.instagramHandle ?? ""} spellCheck={false} />
              <TextField label="WhatsApp number" name="whatsappNumber" type="tel" defaultValue={settings.whatsappNumber ? `+${settings.whatsappNumber}` : ""} hint="With country code. Shows a WhatsApp chat button on the shop." />
              <TextField label="Facebook page link" name="facebookUrl" type="url" defaultValue={settings.facebookUrl ?? ""} spellCheck={false} placeholder="https://www.facebook.com/…" />
            </div>

            <h2 className="!mt-8 font-sans text-lg font-semibold tracking-normal">Payments</h2>
            <CheckboxField
              label="Accept card payments through Stripe"
              name="stripeEnabled"
              defaultChecked={settings.stripeEnabled}
              hint={env.stripeKey && env.stripeWebhook ? "Stripe keys are present." : "Stripe keys are missing on the server, so this option stays hidden at checkout until they are set."}
            />
            <CheckboxField label="Accept bank transfer" name="bankTransferEnabled" defaultChecked={settings.bankTransferEnabled} hint="The order stays unpaid until a staff member confirms the money has arrived." />
            <TextAreaField
              label="Bank transfer instructions"
              name="bankTransferInstructions"
              defaultValue={settings.bankTransferInstructions ?? ""}
              rows={5}
              hint="Shown to the customer after they place the order: account name, number, and what to put as the reference. Required when bank transfer is on."
            />

            <h2 className="!mt-8 font-sans text-lg font-semibold tracking-normal">Gift packaging</h2>
            <CheckboxField label="Offer gift packaging" name="giftWrapEnabled" defaultChecked={settings.giftWrapEnabled} hint="Each product also has its own gift packaging switch." />
            <TextField label={`Price (${settings.currency})`} name="giftWrapPrice" defaultValue={moneyInput(settings.giftWrapPrice)} inputMode="decimal" wrapperClassName="max-w-40" hint="Charged once per cart line, whatever the quantity." />

            <h2 className="!mt-8 font-sans text-lg font-semibold tracking-normal">Search engines</h2>
            <TextField label="Default page title" name="seoTitle" defaultValue={settings.seoTitle ?? ""} maxLength={70} />
            <TextAreaField label="Default description" name="seoDescription" defaultValue={settings.seoDescription ?? ""} rows={2} maxLength={170} />
          </AdminForm>
        </Panel>

        <Panel title="Server configuration" description="Secrets are set in the hosting environment, never here. This only shows whether each one is present.">
          <ul className="space-y-3 text-sm">
            <Ready ok={env.stripeKey} label="STRIPE_SECRET_KEY" />
            <Ready ok={env.stripeWebhook} label="STRIPE_WEBHOOK_SECRET" />
            <Ready ok={env.email} label="RESEND_API_KEY and EMAIL_FROM" />
            <Ready ok={env.storage} label="BLOB_READ_WRITE_TOKEN (image storage)" />
            <Ready ok={env.siteUrl} label="NEXT_PUBLIC_SITE_URL" />
          </ul>
          <p className="mt-4 text-sm text-muted">
            Card payments are marked paid only when Stripe calls <code>/api/webhooks/stripe</code> with a valid signature. Add that URL as a webhook endpoint in the Stripe dashboard.
          </p>
        </Panel>
      </div>
    </>
  );
}
