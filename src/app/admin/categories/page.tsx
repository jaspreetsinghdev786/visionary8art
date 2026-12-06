import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { deleteCategoryAction, saveCategoryAction } from "@/actions/admin/catalog";
import { AdminForm } from "@/components/admin/admin-form";
import { ConfirmCheck, Empty, PageHeader, Panel, Table } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { CheckboxField, TextAreaField, TextField } from "@/components/ui/field";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Categories" };

type Props = { searchParams: Promise<{ edit?: string }> };

export default async function AdminCategoriesPage({ searchParams }: Props) {
  await requireAdmin("catalog");
  const { edit } = await searchParams;
  const categories = await db.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { _count: { select: { products: true } } } });
  const editing = edit ? categories.find((category) => category.id === edit) : undefined;

  const fields = (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Name" name="name" defaultValue={editing?.name} maxLength={80} required />
        <TextField label="URL slug" name="slug" defaultValue={editing?.slug} hint="Leave blank to build it from the name." spellCheck={false} />
      </div>
      <TextAreaField label="Description" name="description" defaultValue={editing?.description ?? ""} rows={3} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="SEO title" name="seoTitle" defaultValue={editing?.seoTitle ?? ""} maxLength={70} />
        <TextField label="Order" name="sortOrder" type="number" min={0} defaultValue={editing?.sortOrder ?? categories.length} />
      </div>
      <TextAreaField label="SEO description" name="seoDescription" defaultValue={editing?.seoDescription ?? ""} rows={2} maxLength={170} />
      <div>
        <label htmlFor="image" className="label">
          Image (optional)
        </label>
        <input id="image" type="file" name="image" accept="image/jpeg,image/png,image/webp" className="input" />
        {editing?.imageUrl ? <CheckboxField label="Remove the current image" name="removeImage" className="mt-2" /> : null}
      </div>
      <CheckboxField label="Show in the shop" name="isActive" defaultChecked={editing?.isActive ?? true} />
    </>
  );

  if (editing) {
    return (
      <>
        <p className="mb-3 text-sm">
          <Link href="/admin/categories" className="underline underline-offset-4">
            All categories
          </Link>
        </p>
        <PageHeader title={`Edit ${editing.name}`} />
        <div className="max-w-2xl space-y-6">
          <Panel>
            <AdminForm key={editing.id} action={saveCategoryAction.bind(null, editing.id)}>
              {fields}
            </AdminForm>
          </Panel>
          <Panel title="Delete category" description={`${editing._count.products} product${editing._count.products === 1 ? "" : "s"} in this category. A category with products cannot be deleted.`}>
            <AdminForm action={deleteCategoryAction.bind(null, editing.id)} submitLabel="Delete category" pendingLabel="Deleting…" variant="danger" size="sm">
              <ConfirmCheck />
            </AdminForm>
          </Panel>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Categories" description="Categories drive the shop menu and filters." />
      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        {categories.length ? (
          <Table caption="Categories" head={["Category", "Products", "Order", "Status"]}>
            {categories.map((category) => (
              <tr key={category.id}>
                <td>
                  <Link href={`/admin/categories?edit=${category.id}`} className="flex items-center gap-3">
                    <span className="relative block size-10 shrink-0 overflow-hidden rounded-sm bg-bone">{category.imageUrl ? <Image src={category.imageUrl} alt="" fill sizes="40px" className="object-cover" /> : null}</span>
                    <span>
                      <span className="block font-semibold underline underline-offset-4">{category.name}</span>
                      <span className="block text-xs text-muted">/{category.slug}</span>
                    </span>
                  </Link>
                </td>
                <td className="tabular-nums">{category._count.products}</td>
                <td className="tabular-nums">{category.sortOrder}</td>
                <td>
                  <Badge tone={category.isActive ? "success" : "outline"}>{category.isActive ? "Shown" : "Hidden"}</Badge>
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <Empty>No categories yet.</Empty>
        )}
        <Panel title="Add a category">
          <AdminForm action={saveCategoryAction.bind(null, null)} submitLabel="Add category" resetOnSuccess>
            {fields}
          </AdminForm>
        </Panel>
      </div>
    </>
  );
}
