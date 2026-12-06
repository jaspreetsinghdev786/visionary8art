import type { Metadata } from "next";
import Link from "next/link";
import { deleteCollectionAction, saveCollectionAction } from "@/actions/admin/catalog";
import { AdminForm } from "@/components/admin/admin-form";
import { ConfirmCheck, Empty, PageHeader, Panel, Table } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { CheckboxField, TextAreaField, TextField } from "@/components/ui/field";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Collections" };

type Props = { searchParams: Promise<{ edit?: string }> };

export default async function AdminCollectionsPage({ searchParams }: Props) {
  await requireAdmin("catalog");
  const { edit } = await searchParams;
  const collections = await db.collection.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { _count: { select: { products: true } } } });
  const editing = edit ? collections.find((collection) => collection.id === edit) : undefined;

  const fields = (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Name" name="name" defaultValue={editing?.name} maxLength={80} required />
        <TextField label="URL slug" name="slug" defaultValue={editing?.slug} hint="Leave blank to build it from the name." spellCheck={false} />
      </div>
      <TextAreaField label="Description" name="description" defaultValue={editing?.description ?? ""} rows={3} />
      <TextField label="Order" name="sortOrder" type="number" min={0} defaultValue={editing?.sortOrder ?? collections.length} wrapperClassName="max-w-40" />
      <div>
        <label htmlFor="image" className="label">
          Image (optional)
        </label>
        <input id="image" type="file" name="image" accept="image/jpeg,image/png,image/webp" className="input" />
        {editing?.imageUrl ? <CheckboxField label="Remove the current image" name="removeImage" className="mt-2" /> : null}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <CheckboxField label="Exclusive" name="isExclusive" defaultChecked={editing?.isExclusive} />
        <CheckboxField label="Limited edition" name="isLimitedEdition" defaultChecked={editing?.isLimitedEdition} />
        <CheckboxField label="Show in the shop" name="isActive" defaultChecked={editing?.isActive ?? true} />
      </div>
    </>
  );

  if (editing) {
    return (
      <>
        <p className="mb-3 text-sm">
          <Link href="/admin/collections" className="underline underline-offset-4">
            All collections
          </Link>
        </p>
        <PageHeader title={`Edit ${editing.name}`} description="Products join a collection from their own edit page." />
        <div className="max-w-2xl space-y-6">
          <Panel>
            <AdminForm key={editing.id} action={saveCollectionAction.bind(null, editing.id)}>
              {fields}
            </AdminForm>
          </Panel>
          <Panel title="Delete collection" description="Its products stay in the shop; they only leave this collection.">
            <AdminForm action={deleteCollectionAction.bind(null, editing.id)} submitLabel="Delete collection" pendingLabel="Deleting…" variant="danger" size="sm">
              <ConfirmCheck />
            </AdminForm>
          </Panel>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Collections" description="Curated groups shown on the Our Collections page." />
      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        {collections.length ? (
          <Table caption="Collections" head={["Collection", "Products", "Order", "Status"]}>
            {collections.map((collection) => (
              <tr key={collection.id}>
                <td>
                  <Link href={`/admin/collections?edit=${collection.id}`} className="font-semibold underline underline-offset-4">
                    {collection.name}
                  </Link>
                  <span className="block text-xs text-muted">/collections/{collection.slug}</span>
                </td>
                <td className="tabular-nums">{collection._count.products}</td>
                <td className="tabular-nums">{collection.sortOrder}</td>
                <td>
                  <span className="flex flex-wrap gap-1">
                    <Badge tone={collection.isActive ? "success" : "outline"}>{collection.isActive ? "Shown" : "Hidden"}</Badge>
                    {collection.isExclusive ? <Badge tone="ink">Exclusive</Badge> : null}
                    {collection.isLimitedEdition ? <Badge tone="brass">Limited</Badge> : null}
                  </span>
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <Empty>No collections yet.</Empty>
        )}
        <Panel title="Add a collection">
          <AdminForm action={saveCollectionAction.bind(null, null)} submitLabel="Add collection" resetOnSuccess>
            {fields}
          </AdminForm>
        </Panel>
      </div>
    </>
  );
}
