import type { Metadata } from "next";
import Link from "next/link";
import { saveEmailTemplateAction } from "@/actions/admin/store";
import { AdminForm } from "@/components/admin/admin-form";
import { Empty, PageHeader, Panel, Table } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { CheckboxField, TextAreaField, TextField } from "@/components/ui/field";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/services/settings";
import { formatDateTime, humanize } from "@/lib/utils";

export const metadata: Metadata = { title: "Email" };

const tone = { SENT: "success", FAILED: "danger", LOGGED: "warn" } as const;

type Props = { searchParams: Promise<{ edit?: string }> };

export default async function AdminEmailTemplatesPage({ searchParams }: Props) {
  await requireAdmin("emailTemplates");
  const { edit } = await searchParams;
  const [settings, templates, recent] = await Promise.all([
    getSettings(),
    db.emailTemplate.findMany({ orderBy: { name: "asc" } }),
    db.notification.findMany({ orderBy: { createdAt: "desc" }, take: 30, select: { id: true, email: true, subject: true, status: true, error: true, createdAt: true } }),
  ]);
  const editing = edit ? templates.find((template) => template.id === edit) : undefined;
  // Only whether a key exists is read here; the key itself never leaves the server.
  const providerReady = Boolean(process.env.RESEND_API_KEY);

  if (editing) {
    const placeholders = [...new Set(`${editing.subject} ${editing.body}`.match(/\{\{\w+\}\}/g) ?? [])];
    return (
      <>
        <p className="mb-3 text-sm">
          <Link href="/admin/email-templates" className="underline underline-offset-4">
            All email templates
          </Link>
        </p>
        <PageHeader title={editing.name} description={`Template key: ${editing.key}`} />
        <Panel className="max-w-3xl">
          <AdminForm key={editing.id} action={saveEmailTemplateAction.bind(null, editing.id)} submitLabel="Save template">
            <TextField label="Subject" name="subject" defaultValue={editing.subject} maxLength={200} required />
            <TextAreaField
              label="Message (plain text)"
              name="body"
              defaultValue={editing.body}
              rows={14}
              required
              className="font-mono text-sm"
              hint={placeholders.length ? `Placeholders in use: ${placeholders.join(" ")}. Keep them spelled exactly; they are replaced when the email is sent.` : undefined}
            />
            <CheckboxField label="Send this email" name="isActive" defaultChecked={editing.isActive} hint="When off, the event still happens but no email goes out." />
          </AdminForm>
        </Panel>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Email" description="Messages sent to customers when something happens to their order, pre-order or request." />
      {providerReady ? null : (
        <p role="status" className="mb-6 rounded-sm border border-line bg-bone px-4 py-3 text-sm">
          No email provider is configured, so nothing is being delivered. Emails are recorded below as “Logged”. Set RESEND_API_KEY and EMAIL_FROM in the hosting environment to start sending.
        </p>
      )}
      <div className="space-y-8">
        <Table caption="Email templates" head={["Template", "Subject", "Status"]}>
          {templates.map((template) => (
            <tr key={template.id}>
              <td>
                <Link href={`/admin/email-templates?edit=${template.id}`} className="font-semibold underline underline-offset-4">
                  {template.name}
                </Link>
                <span className="block text-xs text-muted">{template.key}</span>
              </td>
              <td>{template.subject}</td>
              <td>
                <Badge tone={template.isActive ? "success" : "outline"}>{template.isActive ? "On" : "Off"}</Badge>
              </td>
            </tr>
          ))}
        </Table>

        <section>
          <h2 className="mb-3 font-sans text-lg font-semibold tracking-normal">Last 30 emails</h2>
          {recent.length ? (
            <Table caption="Recent emails" head={["When", "To", "Subject", "Result"]}>
              {recent.map((note) => (
                <tr key={note.id}>
                  <td className="whitespace-nowrap">{formatDateTime(note.createdAt, settings.locale)}</td>
                  <td className="break-all">{note.email}</td>
                  <td>{note.subject}</td>
                  <td>
                    <Badge tone={tone[note.status]}>{humanize(note.status)}</Badge>
                    {note.error ? <span className="mt-1 block text-xs text-danger">{note.error}</span> : null}
                  </td>
                </tr>
              ))}
            </Table>
          ) : (
            <Empty>No emails yet.</Empty>
          )}
        </section>
      </div>
    </>
  );
}
