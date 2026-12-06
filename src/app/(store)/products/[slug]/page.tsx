import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { WishlistButton } from "@/components/store/account-forms";
import { Gallery } from "@/components/store/gallery";
import { Price } from "@/components/store/price";
import { ProductGrid } from "@/components/store/product-card";
import { ProductForm, StickyBuyBar } from "@/components/store/product-form";
import { availabilityLabel, availabilityOf, getProductBySlug, relatedProducts } from "@/services/catalog";
import { getSettings } from "@/services/settings";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { basePrice } from "@/lib/pricing";
import { formatDate, siteUrl } from "@/lib/utils";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Product not found" };
  const description = product.seoDescription ?? product.shortDescription ?? product.description?.slice(0, 160) ?? undefined;
  const image = product.images[0];
  return {
    title: product.seoTitle ?? product.name,
    description,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: {
      title: product.name,
      description,
      url: `/products/${product.slug}`,
      images: image ? [{ url: image.url, width: image.width ?? undefined, height: image.height ?? undefined, alt: image.alt }] : undefined,
    },
  };
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const [settings, related, user] = await Promise.all([getSettings(), relatedProducts(product.id, product.categoryId), getUser()]);
  const saved = user ? (await db.wishlist.count({ where: { userId: user.id, productId: product.id } })) > 0 : false;
  const availability = availabilityOf(product);
  const priced = basePrice(product, 0, product.preorderEnabled) != null;
  const expected = product.preorderAvailableAt ? formatDate(product.preorderAvailableAt, settings.locale) : null;

  const ownStock = product.inventory.find((row) => row.variantId == null);
  const preorderLeft = product.preorderMaxQuantity == null ? null : Math.max(0, product.preorderMaxQuantity - product.preorderCount);
  const maxQuantity = product.preorderEnabled ? preorderLeft : product.variants.length === 0 && ownStock?.isTracked ? ownStock.quantity : null;

  const specs = [
    { label: "Materials", value: product.materials },
    { label: "Dimensions", value: product.dimensions },
    { label: "Finishing", value: product.finishing },
    { label: "Care", value: product.careInstructions },
    { label: "Certifications", value: product.certifications },
    ...(Array.isArray(product.specifications) ? (product.specifications as { label: string; value: string }[]) : []),
  ].filter((row): row is { label: string; value: string } => Boolean(row.value));

  const needed = product.customizationFields.filter((field) => field.isRequired).map((field) => field.label);

  const ratingCount = product.reviews.length;
  const ratingAverage = ratingCount ? product.reviews.reduce((sum, review) => sum + review.rating, 0) / ratingCount : 0;
  const current = basePrice(product, 0, product.preorderEnabled);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    sku: product.sku,
    description: product.shortDescription ?? product.description ?? undefined,
    image: product.images.map((image) => siteUrl(image.url)),
    category: product.category?.name,
    brand: { "@type": "Brand", name: settings.storeName },
    ...(ratingCount ? { aggregateRating: { "@type": "AggregateRating", ratingValue: ratingAverage.toFixed(1), reviewCount: ratingCount } } : {}),
    // No price, no offer: we never publish a price the business has not set.
    ...(current != null
      ? {
          offers: {
            "@type": "Offer",
            url: siteUrl(`/products/${product.slug}`),
            priceCurrency: settings.currency,
            price: (current / 100).toFixed(2),
            availability:
              availability === "PREORDER"
                ? "https://schema.org/PreOrder"
                : availability === "OUT_OF_STOCK"
                  ? "https://schema.org/OutOfStock"
                  : availability === "MADE_TO_ORDER"
                    ? "https://schema.org/MadeToOrder"
                    : "https://schema.org/InStock",
          },
        }
      : {}),
  };

  return (
    <div className="container-page py-8 lg:py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link href="/" className="hover:underline">
          Home
        </Link>{" "}
        /{" "}
        <Link href="/shop" className="hover:underline">
          Shop
        </Link>
        {product.category ? (
          <>
            {" "}
            /{" "}
            <Link href={`/shop?category=${product.category.slug}`} className="hover:underline">
              {product.category.name}
            </Link>
          </>
        ) : null}
      </nav>

      <div className="mt-6 grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <Gallery images={product.images} name={product.name} />
        </div>

        <div>
          <div className="flex flex-wrap gap-1.5">
            {availability === "PREORDER" ? <Badge tone="ink">Pre-order</Badge> : null}
            {product.isPremium ? <Badge tone="brass">Premium</Badge> : null}
            {product.isLimitedEdition ? <Badge tone="outline">Limited edition{product.editionSize ? ` of ${product.editionSize}` : ""}</Badge> : null}
            {product.isCustomizable ? <Badge tone="outline">Personalised</Badge> : null}
          </div>

          <h1 className="mt-4 text-4xl md:text-5xl">{product.name}</h1>

          {ratingCount ? (
            <a href="#reviews" className="mt-3 inline-flex items-center gap-2 text-sm text-ink-soft hover:underline">
              <span className="flex gap-0.5 text-brass" role="img" aria-label={`${ratingAverage.toFixed(1)} out of 5 stars`}>
                {Array.from({ length: 5 }, (_, index) => (
                  <Star key={index} className="size-4" fill={index < Math.round(ratingAverage) ? "currentColor" : "none"} aria-hidden="true" />
                ))}
              </span>
              {ratingCount} {ratingCount === 1 ? "review" : "reviews"}
            </a>
          ) : null}

          <div className="mt-5">
            <Price
              price={product.price}
              salePrice={product.salePrice}
              preorderPrice={product.preorderPrice}
              isPreorder={product.preorderEnabled}
              currency={settings.currency}
              locale={settings.locale}
              size="lg"
            />
          </div>

          {product.shortDescription ? <p className="mt-5 text-lg text-ink-soft">{product.shortDescription}</p> : null}

          <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 border-y border-line py-4 text-sm">
            <dt className="text-muted">Availability</dt>
            <dd className="font-medium">
              {availabilityLabel[availability]}
              {availability === "PREORDER" && expected ? `, expected ${expected}` : ""}
              {availability === "PREORDER" && preorderLeft != null ? ` (${preorderLeft} left)` : ""}
              {availability === "LOW_STOCK" && ownStock ? ` (${ownStock.quantity} left)` : ""}
            </dd>
            {product.leadTimeMinDays || product.leadTimeMaxDays ? (
              <>
                <dt className="text-muted">Estimated delivery</dt>
                <dd className="font-medium">
                  {product.leadTimeMinDays && product.leadTimeMaxDays && product.leadTimeMinDays !== product.leadTimeMaxDays
                    ? `${product.leadTimeMinDays} to ${product.leadTimeMaxDays} days`
                    : `${product.leadTimeMaxDays ?? product.leadTimeMinDays} days`}
                  {availability === "PREORDER" ? " after release" : " from order"}
                </dd>
              </>
            ) : null}
            {needed.length ? (
              <>
                <dt className="text-muted">You will need</dt>
                <dd className="font-medium">
                  {needed.join(", ")}.{" "}
                  <a href="#buy" className="underline decoration-leaf underline-offset-4">
                    Add them below
                  </a>
                </dd>
              </>
            ) : null}
            <dt className="text-muted">SKU</dt>
            <dd className="font-medium">{product.sku}</dd>
            {product.category ? (
              <>
                <dt className="text-muted">Category</dt>
                <dd className="font-medium">
                  <Link href={`/shop?category=${product.category.slug}`} className="underline decoration-brass underline-offset-4">
                    {product.category.name}
                  </Link>
                </dd>
              </>
            ) : null}
          </dl>

          <div id="buy" className="mt-7 scroll-mt-24">
            {priced ? (
              <ProductForm
                product={{
                  id: product.id,
                  price: product.price,
                  salePrice: product.salePrice,
                  preorderEnabled: product.preorderEnabled,
                  preorderPrice: product.preorderPrice,
                  preorderDepositType: product.preorderDepositType,
                  preorderDepositValue: product.preorderDepositValue,
                  giftWrapAvailable: product.giftWrapAvailable,
                }}
                variants={product.variants.map((variant) => ({
                  id: variant.id,
                  name: variant.name,
                  priceDelta: variant.priceDelta,
                  available: product.preorderEnabled || !variant.inventory?.isTracked || variant.inventory.quantity > 0,
                }))}
                fields={product.customizationFields.map((field) => ({
                  id: field.id,
                  label: field.label,
                  type: field.type,
                  helpText: field.helpText,
                  isRequired: field.isRequired,
                  maxLength: field.maxLength,
                  priceDelta: field.priceDelta,
                  options: field.options.map((option) => ({ id: option.id, label: option.label, swatch: option.swatch, priceDelta: option.priceDelta })),
                }))}
                currency={settings.currency}
                locale={settings.locale}
                giftWrapPrice={settings.giftWrapEnabled ? settings.giftWrapPrice : null}
                maxQuantity={maxQuantity}
                expected={expected}
              />
            ) : (
              <div className="rounded-sm border border-line bg-card p-6">
                <h2 className="text-2xl">Ask for a quote</h2>
                <p className="mt-2 text-ink-soft">
                  This piece is priced per order. Tell us what you would like
                  {product.customizationFields.length ? ` (${product.customizationFields.map((field) => field.label.toLowerCase()).join(", ")})` : ""} and we will
                  reply with a price and timing.
                </p>
                <ButtonLink href={`/custom-order?product=${product.slug}`} size="lg" className="mt-5 w-full sm:w-auto">
                  Request a quote
                </ButtonLink>
              </div>
            )}
            <WishlistButton productId={product.id} saved={saved} className="mt-4" />
          </div>

          {product.description ? (
            <section className="mt-10">
              <h2 className="text-2xl">About this piece</h2>
              <div className="mt-3 space-y-4 text-ink-soft">
                {product.description.split(/\n{2,}/).map((paragraph) => (
                  <p key={paragraph.slice(0, 40)}>{paragraph}</p>
                ))}
              </div>
            </section>
          ) : null}

          {specs.length ? (
            <section className="mt-10">
              <h2 className="text-2xl">Details</h2>
              <dl className="mt-3 divide-y divide-line border-y border-line text-sm">
                {specs.map((row) => (
                  <div key={row.label} className="grid grid-cols-[9rem_1fr] gap-4 py-3">
                    <dt className="text-muted">{row.label}</dt>
                    <dd className="whitespace-pre-line">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}
        </div>
      </div>

      <section id="reviews" className="mt-14 border-t border-line pt-10 lg:mt-20 lg:pt-12">
        <h2 className="text-3xl">Reviews</h2>
        {ratingCount ? (
          <ul className="mt-6 grid gap-5 md:grid-cols-2">
            {product.reviews.map((review) => (
              <li key={review.id} className="rounded-sm border border-line bg-card p-6">
                <p className="flex gap-0.5 text-brass" role="img" aria-label={`${review.rating} out of 5 stars`}>
                  {Array.from({ length: 5 }, (_, index) => (
                    <Star key={index} className="size-4" fill={index < review.rating ? "currentColor" : "none"} aria-hidden="true" />
                  ))}
                </p>
                {review.title ? <h3 className="mt-3 font-sans text-base font-semibold">{review.title}</h3> : null}
                <p className="mt-2 text-ink-soft">{review.body}</p>
                <p className="mt-3 text-sm text-muted">
                  {review.authorName}
                  {review.isVerified ? " · Verified purchase" : ""} · {formatDate(review.createdAt, settings.locale)}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-5 max-w-2xl rounded-sm border border-dashed border-line bg-card px-5 py-4 text-sm text-ink-soft">No reviews yet. Customers can review a piece from their order page after it is delivered.</p>
        )}
      </section>

      {related.length ? (
        <section className="mt-20">
          <h2 className="mb-8 text-3xl">You may also like</h2>
          <ProductGrid products={related} />
        </section>
      ) : null}

      {/* Phones and tablets: price and a jump to the purchase area stay in reach while scrolling. */}
      {priced && availability !== "OUT_OF_STOCK" ? (
        <StickyBuyBar>
          <div className="min-w-0">
            <p className="truncate text-sm text-muted">{product.name}</p>
            <Price
              price={product.price}
              salePrice={product.salePrice}
              preorderPrice={product.preorderPrice}
              isPreorder={product.preorderEnabled}
              currency={settings.currency}
              locale={settings.locale}
            />
          </div>
          <a href="#buy" className="inline-flex min-h-12 shrink-0 items-center rounded-sm bg-leaf px-6 font-semibold text-paper active:scale-[0.98]">
            {product.customizationFields.length ? "Personalise" : "Order now"}
          </a>
        </StickyBuyBar>
      ) : null}
    </div>
  );
}
