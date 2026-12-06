import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { siteUrl } from "@/lib/utils";

// Built on request so new products appear without a redeploy.
export const dynamic = "force-dynamic";

const STATIC_PATHS = ["", "/shop", "/collections", "/premium", "/customized", "/custom-order", "/quality", "/order-tracking", "/terms"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, collections] = await Promise.all([
    db.product.findMany({ where: { status: "PUBLISHED" }, select: { slug: true, updatedAt: true } }),
    db.collection.findMany({ where: { isActive: true }, select: { slug: true, updatedAt: true } }),
  ]);

  return [
    ...STATIC_PATHS.map((path) => ({ url: siteUrl(path) })),
    ...collections.map((collection) => ({ url: siteUrl(`/collections/${collection.slug}`), lastModified: collection.updatedAt })),
    ...products.map((product) => ({ url: siteUrl(`/products/${product.slug}`), lastModified: product.updatedAt })),
  ];
}
