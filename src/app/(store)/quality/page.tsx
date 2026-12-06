import type { Metadata } from "next";
import { Award, Gem, Hammer, Leaf, PackageCheck, Ruler, ShieldCheck, Sparkles, type LucideIcon } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { PageHero } from "@/components/store/page-hero";
import { ProductGrid } from "@/components/store/product-card";
import { db } from "@/lib/db";
import { premiumProducts } from "@/services/catalog";
import { getSettings } from "@/services/settings";

export const metadata: Metadata = {
  title: "Quality & craftsmanship",
  description: "How Visionary8Art pieces are made, finished and packed.",
  alternates: { canonical: "/quality" },
};

const icons: Record<string, LucideIcon> = { sparkles: Sparkles, award: Award, gem: Gem, hammer: Hammer, leaf: Leaf, package: PackageCheck, ruler: Ruler, shield: ShieldCheck };

export default async function QualityPage() {
  const [settings, features, products] = await Promise.all([
    getSettings(),
    db.qualityFeature.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
    premiumProducts(4),
  ]);

  return (
    <>
      <PageHero eyebrow="Quality & craftsmanship" title="How our pieces are made." intro={settings.qualityIntro} crumbs={[{ label: "Quality" }]} />
      <div className="container-page py-14 lg:py-20">
        {features.length ? (
          <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => {
              const Icon = icons[feature.icon] ?? Sparkles;
              return (
                <li key={feature.id} className="rounded-sm border border-line bg-card p-7">
                  <Icon className="size-7 text-brass" aria-hidden="true" />
                  <h2 className="mt-4 text-2xl">{feature.title}</h2>
                  <p className="mt-2 whitespace-pre-line text-ink-soft">{feature.body}</p>
                </li>
              );
            })}
          </ul>
        ) : (
          // Quality statements are written and switched on by the business. Until then none are shown.
          <div className="max-w-2xl space-y-4 text-lg text-ink-soft">
            <p>Materials, dimensions, finishing and care details are listed on each product page as we confirm them for that piece.</p>
            <p>If you want to know something specific before ordering, ask us and we will answer for the exact piece you have in mind.</p>
          </div>
        )}

        <div className="mt-12 flex flex-wrap gap-3">
          <ButtonLink href="/shop">Shop all</ButtonLink>
          <ButtonLink href="/custom-order" variant="outline">
            Ask about a piece
          </ButtonLink>
        </div>

        {products.length ? (
          <section className="mt-20">
            <h2 className="mb-8 text-3xl">From the premium collection</h2>
            <ProductGrid products={products} />
          </section>
        ) : null}
      </div>
    </>
  );
}
