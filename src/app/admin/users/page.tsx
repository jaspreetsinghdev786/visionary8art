import type { Metadata } from "next";
import { inviteAdminAction, updateAdminAction } from "@/actions/admin/store";
import { AdminForm } from "@/components/admin/admin-form";
import { PageHeader, Panel } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { SelectField, TextField } from "@/components/ui/field";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/services/settings";
import { formatDateTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Staff and roles" };

const ROLE = { STAFF: "Staff", ADMIN: "Admin", SUPER_ADMIN: "Super admin" } as const;
const small = "input !min-h-10 !py-1.5 text-sm mt-1 font-normal text-ink";

export default async function AdminUsersPage() {
  const me = await requireAdmin("adminUsers");
  const [settings, staff] = await Promise.all([
    getSettings(),
    db.user.findMany({
      where: { role: { not: "CUSTOMER" } },
      orderBy: [{ role: "desc" }, { name: "asc" }],
      select: { id: true, name: true, email: true, role: true, status: true, admin: { select: { title: true, lastLoginAt: true } } },
    }),
  ]);

  return (
    <>
      <PageHeader title="Staff and roles" description="Changing a role or suspending someone signs them out at once." />
      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <ul className="space-y-4">
          {staff.map((person) => (
            <li key={person.id} className="rounded-md border border-line bg-card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">
                    {person.name}
                    {person.id === me.id ? " (you)" : ""}
                  </p>
                  <p className="text-sm text-muted">
                    {person.email} · last sign-in {person.admin?.lastLoginAt ? formatDateTime(person.admin.lastLoginAt, settings.locale) : "never"}
                  </p>
                </div>
                <span className="flex gap-1">
                  <Badge tone="ink">{ROLE[person.role as keyof typeof ROLE]}</Badge>
                  {person.status === "ACTIVE" ? null : <Badge tone="danger">Suspended</Badge>}
                </span>
              </div>
              {person.id === me.id ? (
                <p className="mt-3 text-sm text-muted">You cannot change your own role or access. Ask another super admin.</p>
              ) : (
                <>
                  <AdminForm action={updateAdminAction.bind(null, person.id)} submitLabel="Save" size="sm" variant="outline" className="mt-4 space-y-3">
                    <div className="grid gap-3 sm:grid-cols-3">
                      <label className="block text-xs font-semibold text-muted">
                        Role
                        <select name="role" defaultValue={person.role} className={small}>
                          {Object.entries(ROLE).map(([value, label]) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block text-xs font-semibold text-muted">
                        Access
                        <select name="status" defaultValue={person.status} className={small}>
                          <option value="ACTIVE">Active</option>
                          <option value="SUSPENDED">Suspended</option>
                        </select>
                      </label>
                      <label className="block text-xs font-semibold text-muted">
                        Job title
                        <input name="title" defaultValue={person.admin?.title ?? ""} maxLength={80} className={small} />
                      </label>
                    </div>
                  </AdminForm>
                  <details className="mt-2 text-sm">
                    <summary className="cursor-pointer text-muted">Remove staff access</summary>
                    <AdminForm action={updateAdminAction.bind(null, person.id)} submitLabel="Remove staff access" pendingLabel="Removing…" size="sm" variant="danger" className="mt-2 space-y-2">
                      <input type="hidden" name="intent" value="remove" />
                      <p className="text-ink-soft">The account stays as an ordinary customer account. Invite them again to restore access.</p>
                    </AdminForm>
                  </details>
                </>
              )}
            </li>
          ))}
        </ul>

        <div className="space-y-6">
          <Panel title="Invite someone" description="They get an email with a link to choose their own password. The link works for 24 hours.">
            <AdminForm action={inviteAdminAction} submitLabel="Send invitation" pendingLabel="Sending…" resetOnSuccess>
              <TextField label="Name" name="name" maxLength={80} required autoComplete="off" />
              <TextField label="Email" name="email" type="email" required autoComplete="off" spellCheck={false} />
              <SelectField label="Role" name="role" defaultValue="STAFF">
                {Object.entries(ROLE).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </SelectField>
              <TextField label="Job title (optional)" name="title" maxLength={80} />
            </AdminForm>
          </Panel>
          <Panel title="What each role can do">
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="font-semibold">Staff</dt>
                <dd className="text-ink-soft">Orders, pre-orders, custom orders, customers, stock and reviews.</dd>
              </div>
              <div>
                <dt className="font-semibold">Admin</dt>
                <dd className="text-ink-soft">Everything staff can do, plus refunds, products, categories, coupons, shipping, content, newsletter and email templates.</dd>
              </div>
              <div>
                <dt className="font-semibold">Super admin</dt>
                <dd className="text-ink-soft">Everything, plus store and payment settings, staff accounts and the audit log.</dd>
              </div>
            </dl>
          </Panel>
        </div>
      </div>
    </>
  );
}
