import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { PageHero } from "@/components/store/page-hero";
import { ProductGrid } from "@/components/store/product-card";
import { getCollections, listProducts } from "@/services/catalog";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const collection = (await getCollections()).find((candidate) => candidate.slug === slug);
  if (!collection) return { title: "Collection not found" };
  return {
    title: `${collection.name} collection`,
    description: collection.description ?? undefined,
    alternates: { canonical: `/collections/${collection.slug}` },
    openGraph: { title: collection.name, description: collection.description ?? undefined, images: collection.imageUrl ? [collection.imageUrl] : undefined },
  };
}

export default async function CollectionPage({ params }: Props) {
  const { slug } = await params;
  const collection = (await getCollections()).find((candidate) => candidate.slug === slug);
  if (!collection) notFound();
  const { items } = await listProducts({ collection: slug, perPage: 48 });

  return (
    <>
      <PageHero eyebrow="Collection" title={collection.name} intro={collection.description} crumbs={[{ href: "/collections", label: "Collections" }, { label: collection.name }]}>
        {collection.isExclusive || collection.isLimitedEdition ? (
          <div className="flex gap-1.5">
            {collection.isExclusive ? <Badge tone="brass">Exclusive</Badge> : null}
            {collection.isLimitedEdition ? <Badge tone="ink">Limited edition</Badge> : null}
          </div>
        ) : null}
      </PageHero>
      <div className="container-page py-14 lg:py-20">
        {items.length ? <ProductGrid products={items} eagerCount={4} /> : <p className="text-ink-soft">No pieces are listed in this collection yet.</p>}
      </div>
    </>
  );
}
