import type { Metadata } from "next";
import Link from "next/link";
import { saveProductAction } from "@/actions/admin/catalog";
import { AdminForm } from "@/components/admin/admin-form";
import { ProductFields } from "@/components/admin/product-fields";
import { PageHeader, Panel } from "@/components/admin/ui";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/services/settings";

export const metadata: Metadata = { title: "Add product" };

export default async function NewProductPage() {
  await requireAdmin("catalog");
  const [settings, categories, collections] = await Promise.all([
    getSettings(),
    db.category.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    db.collection.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
  ]);

  return (
    <>
      <p className="mb-3 text-sm">
        <Link href="/admin/products" className="underline underline-offset-4">
          All products
        </Link>
      </p>
      <PageHeader title="Add product" description="Save the details first. Images, variants and customization options are added on the next screen." />
      <Panel className="max-w-4xl">
        <AdminForm action={saveProductAction.bind(null, null)} submitLabel="Create product" pendingLabel="Creating…">
          <ProductFields categories={categories} collections={collections} currency={settings.currency} />
        </AdminForm>
      </Panel>
    </>
  );
}
