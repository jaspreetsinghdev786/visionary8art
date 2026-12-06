import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  addProductImagesAction,
  deleteCustomFieldAction,
  deleteCustomOptionAction,
  deleteProductAction,
  deleteProductImageAction,
  deleteVariantAction,
  saveCustomFieldAction,
  saveCustomOptionAction,
  saveProductAction,
  saveVariantAction,
  updateProductImageAction,
} from "@/actions/admin/catalog";
import { AdminForm } from "@/components/admin/admin-form";
import { ProductFields } from "@/components/admin/product-fields";
import { ConfirmCheck, PageHeader, Panel } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { db } from "@/lib/db";
import { can, requireAdmin } from "@/lib/auth";
import { isOptionType } from "@/lib/pricing";
import { getSettings } from "@/services/settings";
import { humanize, moneyInput } from "@/lib/utils";

export const metadata: Metadata = { title: "Edit product" };

type Props = { params: Promise<{ id: string }> };

const small = "input !min-h-10 !py-1.5 text-sm";
const FIELD_TYPES = ["TEXT", "TEXTAREA", "SELECT", "SIZE", "COLOR", "MATERIAL", "DESIGN", "FINISH", "FILE", "CHECKBOX"];

/** Label wrapped around its control: repeated rows need no ids. */
function Mini({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block text-xs font-semibold text-muted ${className ?? ""}`}>
      {label}
      <span className="mt-1 block font-normal text-ink">{children}</span>
    </label>
  );
}

function Check({ label, name, checked }: { label: string; name: string; checked?: boolean }) {
  return (
    <label className="flex items-center gap-2 text-sm text-ink-soft">
      <input type="checkbox" name={name} defaultChecked={checked} />
      {label}
    </label>
  );
}

export default async function EditProductPage({ params }: Props) {
  const admin = await requireAdmin("catalog");
  const { id } = await params;
  const [settings, product, categories, collections] = await Promise.all([
    getSettings(),
    db.product.findUnique({
      where: { id },
      include: {
        collections: { select: { collectionId: true } },
        images: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
        variants: { orderBy: { sortOrder: "asc" }, include: { inventory: true } },
        customizationFields: { orderBy: { sortOrder: "asc" }, include: { options: { orderBy: { sortOrder: "asc" } } } },
      },
    }),
    db.category.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    db.collection.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
  ]);
  if (!product) notFound();

  return (
    <>
      <p className="mb-3 text-sm">
        <Link href="/admin/products" className="underline underline-offset-4">
          All products
        </Link>
      </p>
      <PageHeader title={product.name}>
        <Badge tone={product.status === "PUBLISHED" ? "success" : product.status === "DRAFT" ? "warn" : "outline"}>{humanize(product.status)}</Badge>
        {product.status === "PUBLISHED" ? (
          <ButtonLink href={`/products/${product.slug}`} variant="outline" size="sm" target="_blank">
            View in shop
          </ButtonLink>
        ) : null}
        {can(admin.role, "inventory") ? (
          <ButtonLink href={`/admin/inventory?q=${encodeURIComponent(product.sku)}`} variant="outline" size="sm">
            Stock
          </ButtonLink>
        ) : null}
      </PageHeader>

      <div className="max-w-4xl space-y-6">
        <Panel title="Details">
          <AdminForm action={saveProductAction.bind(null, product.id)} submitLabel="Save product">
            <ProductFields product={product} categories={categories} collections={collections} currency={settings.currency} />
          </AdminForm>
        </Panel>

        <Panel id="images" title="Images" description="The main image is used on cards, in the cart and when the page is shared. Images are converted to WebP and stripped of metadata on upload.">
          {product.images.length ? (
            <ul className="mb-6 grid gap-4 sm:grid-cols-2">
              {product.images.map((image) => (
                <li key={image.id} className="flex gap-3 rounded-sm border border-line p-3">
                  <span className="relative block size-24 shrink-0 overflow-hidden rounded-sm bg-bone">
                    <Image src={image.thumbUrl ?? image.url} alt="" fill sizes="96px" className="object-cover" />
                  </span>
                  <div className="min-w-0 flex-1 space-y-2">
                    {image.isPrimary ? <Badge tone="brass">Main image</Badge> : null}
                    <AdminForm action={updateProductImageAction.bind(null, image.id)} size="sm" variant="outline" className="space-y-2">
                      <Mini label="Alt text (describe the photo)">
                        <input name="alt" defaultValue={image.alt} maxLength={200} className={small} />
                      </Mini>
                      <Mini label="Order" className="w-24">
                        <input name="sortOrder" type="number" min={0} defaultValue={image.sortOrder} className={small} />
                      </Mini>
                      {image.isPrimary ? null : (
                        <button type="submit" name="intent" value="primary" className="text-sm font-semibold underline underline-offset-4">
                          Save and make main image
                        </button>
                      )}
                    </AdminForm>
                    <AdminForm action={deleteProductImageAction.bind(null, image.id)} submitLabel="Remove" pendingLabel="Removing…" size="sm" variant="ghost" />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mb-4 text-sm text-muted">No images yet. A product without an image shows a plain placeholder in the shop.</p>
          )}
          <AdminForm action={addProductImagesAction.bind(null, product.id)} submitLabel="Upload" pendingLabel="Uploading…" resetOnSuccess>
            <Mini label="Add images (JPG, PNG or WebP, up to 8 MB each, 10 at a time)">
              <input type="file" name="images" accept="image/jpeg,image/png,image/webp" multiple required className="input file:mr-3 file:rounded-sm file:border-0 file:bg-ink file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-paper" />
            </Mini>
            <Mini label="Alt text for these images">
              <input name="alt" defaultValue={product.name} maxLength={200} className={small} />
            </Mini>
          </AdminForm>
        </Panel>

        <Panel id="variants" title="Variants" description="Sizes or versions sold under this product, each with its own SKU, price adjustment and stock. Leave empty for a single-version product.">
          <ul className="space-y-4">
            {product.variants.map((variant) => (
              <li key={variant.id} className="rounded-sm border border-line p-3">
                <AdminForm action={saveVariantAction.bind(null, product.id, variant.id)} size="sm" variant="outline">
                  <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr_7rem_5rem]">
                    <Mini label="Name">
                      <input name="name" defaultValue={variant.name} maxLength={80} required className={small} />
                    </Mini>
                    <Mini label="SKU">
                      <input name="sku" defaultValue={variant.sku} required spellCheck={false} className={small} />
                    </Mini>
                    <Mini label={`Price +/− (${settings.currency})`}>
                      <input name="priceDelta" defaultValue={(variant.priceDelta / 100).toFixed(2)} inputMode="decimal" className={small} />
                    </Mini>
                    <Mini label="Order">
                      <input name="sortOrder" type="number" min={0} defaultValue={variant.sortOrder} className={small} />
                    </Mini>
                  </div>
                  <div className="flex flex-wrap items-center gap-4">
                    <Check label="Active" name="isActive" checked={variant.isActive} />
                    <span className="text-sm text-muted">{variant.inventory?.isTracked ? `${variant.inventory.quantity} in stock` : "Made to order"}</span>
                  </div>
                </AdminForm>
                <details className="mt-2 text-sm">
                  <summary className="cursor-pointer text-muted">Delete this variant</summary>
                  <AdminForm action={deleteVariantAction.bind(null, product.id, variant.id)} submitLabel="Delete variant" pendingLabel="Deleting…" size="sm" variant="danger" className="mt-2 space-y-2">
                    <ConfirmCheck label="Delete this variant and its stock record. Past orders keep their own copy." />
                  </AdminForm>
                </details>
              </li>
            ))}
          </ul>
          <h3 className="mb-2 mt-6 font-sans text-sm font-semibold">Add a variant</h3>
          <AdminForm action={saveVariantAction.bind(null, product.id, null)} submitLabel="Add variant" size="sm" resetOnSuccess>
            <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr_7rem_5rem]">
              <Mini label="Name">
                <input name="name" maxLength={80} required placeholder="Large" className={small} />
              </Mini>
              <Mini label="SKU">
                <input name="sku" required spellCheck={false} placeholder={`${product.sku}-L`} className={small} />
              </Mini>
              <Mini label={`Price +/− (${settings.currency})`}>
                <input name="priceDelta" inputMode="decimal" placeholder="0.00" className={small} />
              </Mini>
              <Mini label="Order">
                <input name="sortOrder" type="number" min={0} defaultValue={product.variants.length} className={small} />
              </Mini>
            </div>
            <input type="hidden" name="isActive" value="on" />
          </AdminForm>
        </Panel>

        <Panel id="customization" title="Customization options" description="Inputs shown to the shopper on the product page. Charges here are added to the price on the server; the browser never sets a price.">
          <ul className="space-y-5">
            {product.customizationFields.map((field) => (
              <li key={field.id} className="rounded-sm border border-line p-3">
                <AdminForm action={saveCustomFieldAction.bind(null, product.id, field.id)} size="sm" variant="outline">
                  <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr_6rem_6rem_5rem]">
                    <Mini label="Label">
                      <input name="label" defaultValue={field.label} maxLength={80} required className={small} />
                    </Mini>
                    <Mini label="Type">
                      <select name="type" defaultValue={field.type} className={small}>
                        {FIELD_TYPES.map((type) => (
                          <option key={type} value={type}>
                            {humanize(type)}
                          </option>
                        ))}
                      </select>
                    </Mini>
                    <Mini label="Max length">
                      <input name="maxLength" type="number" min={1} defaultValue={field.maxLength ?? ""} className={small} />
                    </Mini>
                    <Mini label="Charge">
                      <input name="priceDelta" defaultValue={moneyInput(field.priceDelta)} inputMode="decimal" className={small} />
                    </Mini>
                    <Mini label="Order">
                      <input name="sortOrder" type="number" min={0} defaultValue={field.sortOrder} className={small} />
                    </Mini>
                  </div>
                  <Mini label="Help text">
                    <input name="helpText" defaultValue={field.helpText ?? ""} maxLength={200} className={small} />
                  </Mini>
                  <div className="flex flex-wrap gap-4">
                    <Check label="Required" name="isRequired" checked={field.isRequired} />
                    <Check label="Active" name="isActive" checked={field.isActive} />
                  </div>
                </AdminForm>

                {isOptionType(field.type) ? (
                  <div className="mt-4 border-t border-line pt-3">
                    <h3 className="font-sans text-sm font-semibold">Choices</h3>
                    <ul className="mt-2 space-y-2">
                      {field.options.map((option) => (
                        <li key={option.id} className="flex flex-wrap items-start gap-3">
                          <AdminForm action={saveCustomOptionAction.bind(null, product.id, field.id, option.id)} size="sm" variant="outline" className="flex flex-wrap items-end gap-3 space-y-0">
                            <Mini label="Label">
                              <input name="label" defaultValue={option.label} maxLength={80} required className={`${small} w-40`} />
                            </Mini>
                            {field.type === "COLOR" ? (
                              <Mini label="Swatch">
                                <input name="swatch" defaultValue={option.swatch ?? ""} placeholder="#3d2616" className={`${small} w-28`} />
                              </Mini>
                            ) : null}
                            <Mini label="Price +/−">
                              <input name="priceDelta" defaultValue={(option.priceDelta / 100).toFixed(2)} inputMode="decimal" className={`${small} w-24`} />
                            </Mini>
                            <Mini label="Order">
                              <input name="sortOrder" type="number" min={0} defaultValue={option.sortOrder} className={`${small} w-20`} />
                            </Mini>
                            <Check label="Active" name="isActive" checked={option.isActive} />
                          </AdminForm>
                          <AdminForm action={deleteCustomOptionAction.bind(null, product.id, option.id)} submitLabel="Remove" pendingLabel="Removing…" size="sm" variant="ghost" className="space-y-0 self-end" />
                        </li>
                      ))}
                    </ul>
                    <AdminForm action={saveCustomOptionAction.bind(null, product.id, field.id, null)} submitLabel="Add choice" size="sm" resetOnSuccess className="mt-3 flex flex-wrap items-end gap-3 space-y-0">
                      <Mini label="New choice">
                        <input name="label" maxLength={80} required className={`${small} w-40`} />
                      </Mini>
                      {field.type === "COLOR" ? (
                        <Mini label="Swatch">
                          <input name="swatch" placeholder="#3d2616" className={`${small} w-28`} />
                        </Mini>
                      ) : null}
                      <Mini label="Price +/−">
                        <input name="priceDelta" inputMode="decimal" placeholder="0.00" className={`${small} w-24`} />
                      </Mini>
                      <input type="hidden" name="sortOrder" value={field.options.length} />
                      <input type="hidden" name="isActive" value="on" />
                    </AdminForm>
                  </div>
                ) : null}

                <details className="mt-3 text-sm">
                  <summary className="cursor-pointer text-muted">Delete this field</summary>
                  <AdminForm action={deleteCustomFieldAction.bind(null, product.id, field.id)} submitLabel="Delete field" pendingLabel="Deleting…" size="sm" variant="danger" className="mt-2 space-y-2">
                    <ConfirmCheck label="Delete this field and its choices. Past orders keep their own copy." />
                  </AdminForm>
                </details>
              </li>
            ))}
          </ul>
          <h3 className="mb-2 mt-6 font-sans text-sm font-semibold">Add a field</h3>
          <AdminForm action={saveCustomFieldAction.bind(null, product.id, null)} submitLabel="Add field" size="sm" resetOnSuccess>
            <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr_6rem_6rem]">
              <Mini label="Label">
                <input name="label" maxLength={80} required placeholder="Name to engrave" className={small} />
              </Mini>
              <Mini label="Type">
                <select name="type" defaultValue="TEXT" className={small}>
                  {FIELD_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {humanize(type)}
                    </option>
                  ))}
                </select>
              </Mini>
              <Mini label="Max length">
                <input name="maxLength" type="number" min={1} className={small} />
              </Mini>
              <Mini label="Charge">
                <input name="priceDelta" inputMode="decimal" placeholder="0.00" className={small} />
              </Mini>
            </div>
            <Check label="Required" name="isRequired" />
            <input type="hidden" name="sortOrder" value={product.customizationFields.length} />
            <input type="hidden" name="isActive" value="on" />
          </AdminForm>
        </Panel>

        <Panel title="Delete product" description="Only draft or archived products can be deleted. Past orders keep their own copy of the name, SKU and price.">
          <AdminForm action={deleteProductAction.bind(null, product.id)} submitLabel="Delete product" pendingLabel="Deleting…" variant="danger" size="sm">
            <ConfirmCheck label="Delete this product, its images, variants and customization options." />
          </AdminForm>
        </Panel>
      </div>
    </>
  );
}
