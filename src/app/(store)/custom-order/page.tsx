import type { Metadata } from "next";
import { PageHero } from "@/components/store/page-hero";
import { CustomRequestForm } from "@/components/store/custom-order-forms";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { getCategories } from "@/services/catalog";

export const metadata: Metadata = {
  title: "Request a custom order",
  description: "Tell Visionary8Art what you would like made. We reply with a design preview and a quote before anything is produced.",
  alternates: { canonical: "/custom-order" },
};

const steps = [
  { title: "Send your idea", body: "Describe the piece and attach reference photos if you have them." },
  { title: "We review and quote", body: "We reply with a price, timing and, where it helps, a design preview." },
  { title: "Approve and pay", body: "Nothing is made until you approve the quote and pay for it." },
  { title: "We make it", body: "You can follow the request and the order from the link we email you." },
];

type Props = { searchParams: Promise<{ product?: string }> };

export default async function CustomOrderPage({ searchParams }: Props) {
  const { product: slug } = await searchParams;
  const [user, categories, product] = await Promise.all([
    getUser(),
    getCategories(),
    slug ? db.product.findFirst({ where: { slug, status: "PUBLISHED" }, select: { slug: true, name: true } }) : null,
  ]);

  return (
    <>
      <PageHero
        eyebrow="Request a custom order"
        title="Tell us what you would like made."
        intro="For pieces priced per order, and for ideas that are not in the shop. Sending a request is free and does not commit you to anything."
        crumbs={[{ label: "Custom order" }]}
      />
      <div className="container-page grid gap-14 py-14 lg:grid-cols-[1fr_20rem] lg:py-20">
        <CustomRequestForm
          categories={categories.map((category) => ({ id: category.id, name: category.name }))}
          defaults={{ name: user?.name ?? "", email: user?.email ?? "", phone: user?.phone ?? "" }}
          product={product}
        />
        <aside aria-labelledby="how-title" className="lg:sticky lg:top-28 lg:self-start">
          <h2 id="how-title" className="text-2xl">
            How it works
          </h2>
          <ol className="mt-5 space-y-5">
            {steps.map((step, index) => (
              <li key={step.title} className="grid grid-cols-[2rem_1fr] gap-3">
                <span className="font-display text-2xl text-brass" aria-hidden="true">
                  {index + 1}
                </span>
                <span>
                  <span className="block font-semibold">{step.title}</span>
                  <span className="block text-sm text-ink-soft">{step.body}</span>
                </span>
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </>
  );
}
