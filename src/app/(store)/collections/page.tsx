import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { PageHero } from "@/components/store/page-hero";
import { getCategories, getCollections } from "@/services/catalog";

export const metadata: Metadata = {
  title: "Our collections",
  description: "Browse Visionary8Art collections and categories: themed sets, wall art, key holders, clocks, signs, keychains and gifts.",
  alternates: { canonical: "/collections" },
};

export default async function CollectionsPage() {
  const [collections, categories] = await Promise.all([getCollections(), getCategories()]);

  return (
    <>
      <PageHero eyebrow="Our collections" title="Grouped by theme, made one at a time." intro="Start from a theme, or go straight to a category." crumbs={[{ label: "Collections" }]} />

      <section className="container-page py-14 lg:py-20">
        <h2 className="text-3xl">Collections</h2>
        {collections.length ? (
          <ul className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {collections.map((collection) => (
              <li key={collection.slug}>
                <Link href={`/collections/${collection.slug}`} className="group block">
                  <span className="zoom-frame relative block aspect-[4/3] rounded-sm">
                    {collection.imageUrl ? <Image src={collection.imageUrl} alt="" fill sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw" className="object-cover" /> : null}
                    <span className="absolute left-3 top-3 flex gap-1.5">
                      {collection.isExclusive ? <Badge tone="brass">Exclusive</Badge> : null}
                      {collection.isLimitedEdition ? <Badge tone="ink">Limited edition</Badge> : null}
                    </span>
                  </span>
                  <span className="mt-4 block font-display text-2xl group-hover:underline group-hover:decoration-brass group-hover:underline-offset-4">{collection.name}</span>
                  {collection.description ? <span className="mt-1 block text-ink-soft">{collection.description}</span> : null}
                  <span className="mt-1 block text-sm text-muted">
                    {collection._count.products} {collection._count.products === 1 ? "piece" : "pieces"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-ink-soft">Collections are being put together. Browse by category below.</p>
        )}
      </section>

      <section className="border-t border-line bg-bone/50 py-14 lg:py-20">
        <div className="container-page">
          <h2 className="text-3xl">Categories</h2>
          <ul className="mt-8 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
            {categories.map((category) => (
              <li key={category.slug}>
                <Link href={`/shop?category=${category.slug}`} className="group block">
                  <span className="zoom-frame relative block aspect-square rounded-sm">
                    {category.imageUrl ? <Image src={category.imageUrl} alt="" fill sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw" className="object-cover" /> : null}
                  </span>
                  <span className="mt-3 block font-semibold group-hover:underline group-hover:decoration-brass group-hover:underline-offset-4">{category.name}</span>
                  <span className="block text-sm text-muted">
                    {category._count.products} {category._count.products === 1 ? "piece" : "pieces"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
