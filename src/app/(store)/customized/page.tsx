import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { PageHero } from "@/components/store/page-hero";
import { ProductGrid } from "@/components/store/product-card";
import { customizableProducts } from "@/services/catalog";

export const metadata: Metadata = {
  title: "Customized products",
  description: "Visionary8Art pieces you can personalise with names, dates, messages and your own photos.",
  alternates: { canonical: "/customized" },
};

const steps = [
  { title: "Pick a piece", body: "Every piece on this page has personalisation options on its product page." },
  { title: "Add your details", body: "Names, dates, messages, design choices or your own photos, depending on the piece." },
  { title: "We make it", body: "Your details are saved with the order and stay visible on your order page." },
];

export default async function CustomizedPage() {
  const products = await customizableProducts(48);
  return (
    <>
      <PageHero
        eyebrow="Customized products"
        title="Personalised with your details."
        intro="Add names, dates, messages or photos on the product page. Any extra charge for an option is shown before you add it to your cart."
        crumbs={[{ label: "Customized" }]}
      />
      <section className="container-page py-14">
        <ol className="grid gap-6 md:grid-cols-3">
          {steps.map((step, index) => (
            <li key={step.title} className="rounded-sm border border-line bg-card p-6">
              <p className="font-display text-4xl text-brass">{index + 1}</p>
              <h2 className="mt-3 font-sans text-lg font-semibold tracking-normal">{step.title}</h2>
              <p className="mt-1 text-ink-soft">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>
      <div className="container-page pb-14 lg:pb-20">
        {products.length ? <ProductGrid products={products} eagerCount={4} /> : <p className="text-ink-soft">No customizable pieces are listed yet.</p>}
        <p className="mt-14 text-ink-soft">
          Need something that is not listed?{" "}
          <ButtonLink href="/custom-order" variant="link">
            Request a custom order
          </ButtonLink>
        </p>
      </div>
    </>
  );
}
