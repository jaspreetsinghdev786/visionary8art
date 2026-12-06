import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { PageHero } from "@/components/store/page-hero";
import { ProductGrid } from "@/components/store/product-card";
import { getCollections, premiumProducts } from "@/services/catalog";

export const metadata: Metadata = {
  title: "Premium collection",
  description: "The Visionary8Art premium collection.",
  alternates: { canonical: "/premium" },
};

export default async function PremiumPage() {
  const [products, collections] = await Promise.all([premiumProducts(48), getCollections()]);
  const special = collections.filter((collection) => collection.isExclusive || collection.isLimitedEdition);

  return (
    <>
      <PageHero
        eyebrow="Premium collection"
        title="Our premium pieces."
        intro="Pieces we mark as premium. Each product page lists the materials, dimensions, finishing and care details we have confirmed for it."
        crumbs={[{ label: "Premium" }]}
      />
      <div className="container-page py-14 lg:py-20">
        {products.length ? <ProductGrid products={products} eagerCount={4} /> : <p className="text-ink-soft">No pieces are marked premium yet.</p>}

        {special.length ? (
          <section className="mt-20">
            <h2 className="text-3xl">Exclusive and limited collections</h2>
            <ul className="mt-6 flex flex-wrap gap-3">
              {special.map((collection) => (
                <li key={collection.slug}>
                  <ButtonLink href={`/collections/${collection.slug}`} variant="outline">
                    {collection.name}
                  </ButtonLink>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="mt-20 rounded-sm bg-ink p-8 text-paper md:p-12">
          <h2 className="text-3xl">Want something made only for you?</h2>
          <p className="mt-3 max-w-xl text-paper/75">Send us your idea, size and reference photos. We reply with a design preview and a quote before anything is made.</p>
          <ButtonLink href="/custom-order" variant="light" className="mt-6">
            Request a custom order
          </ButtonLink>
        </section>
      </div>
    </>
  );
}
