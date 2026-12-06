import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Empty, FilterBar, PageHeader, Pager, Table } from "@/components/admin/ui";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/services/settings";
import { formatMoney, humanize } from "@/lib/utils";
import type { Prisma } from "@/generated/prisma/client";

export const metadata: Metadata = { title: "Products" };

const PER_PAGE = 25;
const tone = { DRAFT: "warn", PUBLISHED: "success", ARCHIVED: "outline" } as const;

type Props = { searchParams: Promise<{ q?: string; status?: string; category?: string; price?: string; page?: string }> };

export default async function AdminProductsPage({ searchParams }: Props) {
  await requireAdmin("catalog");
  const params = await searchParams;
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const q = params.q?.trim().slice(0, 80);

  const where: Prisma.ProductWhereInput = {
    ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { sku: { contains: q, mode: "insensitive" } }] } : {}),
    ...(params.status === "DRAFT" || params.status === "PUBLISHED" || params.status === "ARCHIVED" ? { status: params.status } : {}),
    ...(params.category ? { categoryId: params.category } : {}),
    ...(params.price === "none" ? { price: null } : {}),
  };

  const [settings, categories, total, products] = await Promise.all([
    getSettings(),
    db.category.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    db.product.count({ where }),
    db.product.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
      select: {
        id: true,
        name: true,
        sku: true,
        status: true,
        price: true,
        salePrice: true,
        isFeatured: true,
        isPremium: true,
        preorderEnabled: true,
        category: { select: { name: true } },
        images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1, select: { url: true, thumbUrl: true } },
        inventory: { select: { quantity: true, isTracked: true } },
      },
    }),
  ]);

  const href = (target: number) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries({ ...params, page: String(target) })) if (value) query.set(key, value);
    return `/admin/products?${query}`;
  };

  return (
    <>
      <PageHeader title="Products" description={`${total} product${total === 1 ? "" : "s"}.`}>
        <ButtonLink href="/admin/products/new">Add product</ButtonLink>
      </PageHeader>

      <FilterBar>
        <div>
          <label htmlFor="q" className="label">
            Search
          </label>
          <input id="q" name="q" type="search" defaultValue={q} placeholder="Name or SKU" className="input w-56" />
        </div>
        <div>
          <label htmlFor="status" className="label">
            Status
          </label>
          <select id="status" name="status" defaultValue={params.status ?? ""} className="input">
            <option value="">All</option>
            <option value="PUBLISHED">Published</option>
            <option value="DRAFT">Draft</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </div>
        <div>
          <label htmlFor="category" className="label">
            Category
          </label>
          <select id="category" name="category" defaultValue={params.category ?? ""} className="input">
            <option value="">All</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="price" className="label">
            Price
          </label>
          <select id="price" name="price" defaultValue={params.price ?? ""} className="input">
            <option value="">Any</option>
            <option value="none">Not set</option>
          </select>
        </div>
      </FilterBar>

      {products.length ? (
        <Table caption="Products" head={["Product", "Category", "Price", "Stock", "Status"]}>
          {products.map((product) => {
            const image = product.images[0];
            const tracked = product.inventory.filter((row) => row.isTracked);
            return (
              <tr key={product.id}>
                <td>
                  <Link href={`/admin/products/${product.id}`} className="flex items-center gap-3">
                    <span className="relative block size-12 shrink-0 overflow-hidden rounded-sm bg-bone">
                      {image ? <Image src={image.thumbUrl ?? image.url} alt="" fill sizes="48px" className="object-cover" /> : null}
                    </span>
                    <span>
                      <span className="block font-semibold underline underline-offset-4">{product.name}</span>
                      <span className="block text-xs text-muted">{product.sku}</span>
                    </span>
                  </Link>
                </td>
                <td>{product.category?.name ?? "–"}</td>
                <td className="whitespace-nowrap tabular-nums">
                  {product.price == null ? <span className="text-muted">Not set</span> : formatMoney(product.salePrice ?? product.price, settings.currency, settings.locale)}
                  {product.salePrice != null ? <span className="block text-xs text-muted line-through">{formatMoney(product.price!, settings.currency, settings.locale)}</span> : null}
                </td>
                <td className="whitespace-nowrap">{product.preorderEnabled ? "Pre-order" : tracked.length ? `${tracked.reduce((sum, row) => sum + row.quantity, 0)} in stock` : "Made to order"}</td>
                <td>
                  <span className="flex flex-wrap gap-1">
                    <Badge tone={tone[product.status]}>{humanize(product.status)}</Badge>
                    {product.isFeatured ? <Badge tone="brass">Featured</Badge> : null}
                    {product.isPremium ? <Badge tone="ink">Premium</Badge> : null}
                  </span>
                </td>
              </tr>
            );
          })}
        </Table>
      ) : (
        <Empty>No products match.</Empty>
      )}
      <Pager page={page} pages={Math.ceil(total / PER_PAGE)} href={href} />
    </>
  );
}
