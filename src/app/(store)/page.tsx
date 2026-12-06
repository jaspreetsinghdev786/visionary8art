import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Star } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Price } from "@/components/store/price";
import { FollowText } from "@/components/store/follow-text";
import { ProductGrid, ProductGridSkeleton } from "@/components/store/product-card";
import {
  bestSellers,
  customizableProducts,
  featuredProducts,
  getCategories,
  getCollections,
  homeBanners,
  latestReviews,
  preorderProducts,
} from "@/services/catalog";
import { getSettings } from "@/services/settings";
import { siteUrl } from "@/lib/utils";

const HERO_BLUR = "data:image/webp;base64,UklGRoAAAABXRUJQVlA4IHQAAAAQBACdASoYAAoAPu1iqk2ppaQiMAgBMB2JYgCw7CKJBq+PyHvHrd7LAAD+3pTpKknnsBByiEM89wYTJqzTEzD4Nkim5FsoE/IMtpUBf83AOfM/hRhswTE3dYcwJCv90AggrBPJhSuv0myGfliZKny4DAAAAA==";

function SectionHeading({ title, href, linkLabel }: { title: string; href?: string; linkLabel?: string }) {
  return (
    <div className="reveal mb-8 flex flex-wrap items-end justify-between gap-4 lg:mb-10">
      <h2 className="text-4xl md:text-5xl">{title}</h2>
      {href ? (
        <Link href={href} className="group inline-flex items-center gap-2 font-display text-lg text-leaf underline decoration-leaf underline-offset-[7px] md:text-xl">
          {linkLabel ?? "View all"}
          <ArrowRight className="size-5 transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
        </Link>
      ) : null}
    </div>
  );
}

const CARD = "group flex h-full flex-col overflow-hidden rounded-sm border border-line bg-paper shadow-[0_1px_2px_rgb(23_19_15/0.06)] transition-shadow duration-300 hover:shadow-[0_10px_24px_-14px_rgb(23_19_15/0.35)]";

export default async function HomePage() {
  // Only what the first screen needs. Everything lower streams in behind a placeholder (see the Suspense blocks).
  const [settings, banners, categories] = await Promise.all([getSettings(), homeBanners(), getCategories()]);

  const hero = banners.find((banner) => banner.placement === "HOME_HERO");
  const promos = banners.filter((banner) => banner.placement === "HOME_PROMO");
  const heroImage = hero?.imageUrl ?? null;
  // "First sentence. Second sentence." in the banner title becomes a plain line and an accent line.
  const heroTitle = hero?.title ?? "Art for the home. Personal to you.";
  const split = heroTitle.indexOf(". ");
  const heroLead = split > 0 ? heroTitle.slice(0, split + 1) : heroTitle;
  const heroAccent = split > 0 ? heroTitle.slice(split + 2) : null;

  // Answers describe how this site works. Nothing here promises a time, price or policy the owner has not set.
  const faqs = [
    {
      question: "How long does a piece take?",
      answer: "It depends on the piece. Where a delivery estimate has been set, it is shown beside the price on the product page. Pre-order pieces show their expected date. For a custom request, the timing comes with your quote.",
    },
    {
      question: "How do I send my photos, names or wording?",
      answer: "Pieces that need your details ask for them on the product page, before you add to cart. For a custom request you can attach up to 5 reference images (JPG, PNG or WebP, up to 8 MB each).",
    },
    {
      question: "How much is shipping?",
      answer: "The delivery options for your address and their cost are shown at checkout, before you pay.",
    },
    {
      question: "Can I change an order after placing it?",
      answer: `Contact us as soon as you can with your order number${settings.supportEmail ? ` at ${settings.supportEmail}` : ""}. Whether a change is possible depends on how far the piece has progressed. You can check its status any time under Track an order.`,
    },
  ];

  const organization = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: settings.storeName,
    url: siteUrl(),
    logo: siteUrl("/brand/logo.png"),
    ...(settings.supportEmail ? { email: settings.supportEmail } : {}),
    ...(settings.instagramHandle ? { sameAs: [`https://www.instagram.com/${settings.instagramHandle.replace(/^@/, "")}/`] } : {}),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organization).replace(/</g, "\\u003c") }} />

      {/* Hero: full-width photo with the copy on the empty wall at wide sizes; same on tablets, with a soft wall-coloured fade under the copy; copy above the photo on phones. */}
      <section className="relative isolate overflow-hidden bg-[#ecd2a6]">
        <div className="container-page md:flex md:min-h-[29rem] md:items-center lg:min-h-[min(42.75vw,46rem)]">
          <div className="hero-in py-10 sm:py-14 md:w-[46%] md:pr-6 lg:py-16 lg:pr-0">
            <p className="text-[0.78rem] font-semibold uppercase tracking-[0.34em] text-ink">{hero?.eyebrow ?? settings.storeName}</p>
            <h1 className="hero-title mt-5 text-[clamp(2.4rem,4.7vw,5.25rem)] md:max-lg:text-[clamp(2.1rem,4.4vw,2.75rem)]" aria-label={heroTitle}>
              <FollowText text={heroLead} className="block xl:whitespace-nowrap" />
              {heroAccent ? (
                <em className="block text-leaf xl:whitespace-nowrap">
                  <FollowText text={heroAccent} startAt={heroLead.replaceAll(" ", "").length + 4} />
                </em>
              ) : null}
            </h1>
            <p className="mt-6 max-w-md text-lg text-ink-soft xl:text-xl">
              {hero?.body ?? settings.tagline ?? "Personalised decor, keepsakes and gifts, made to order."}
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-x-8 gap-y-4">
              <Link
                href={hero?.ctaHref ?? "/shop"}
                className="group inline-flex min-h-14 items-center gap-3 rounded-sm bg-leaf px-8 text-lg font-semibold text-paper transition-colors hover:bg-leaf-deep active:scale-[0.98]"
              >
                {hero?.ctaLabel ?? "Shop the collection"}
                <ArrowRight className="size-5 transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
              </Link>
              <Link href="/custom-order" className="text-lg font-semibold underline decoration-ink decoration-2 underline-offset-[7px] transition-colors hover:text-leaf hover:decoration-leaf">
                Request a custom order
              </Link>
            </div>
          </div>
        </div>
        {heroImage ? (
          <div className="hero-photo relative aspect-[4/3] sm:aspect-[16/9] md:absolute md:inset-0 md:-z-10 md:aspect-auto">
            <Image
              src={heroImage}
              alt=""
              fill
              preload
              quality={85}
              sizes="100vw"
              placeholder={heroImage === "/brand/hero-home.webp" ? "blur" : "empty"}
              blurDataURL={heroImage === "/brand/hero-home.webp" ? HERO_BLUR : undefined}
              className="object-cover object-[76%_center] md:object-right lg:object-center"
            />
            {/* Tablets crop the photo closer, so the copy needs a calm backdrop where the vase would sit under it. */}
            <div className="absolute inset-0 hidden bg-linear-to-r from-[#ecd2a6] from-22% via-[#ecd2a6]/85 via-40% to-transparent to-56% md:max-lg:block" aria-hidden="true" />
          </div>
        ) : null}
      </section>

      {/* Categories: one tall tile and a grid of labelled cards */}
      <section className="border-b border-line bg-card py-14 lg:py-20">
        <div className="container-page">
          <div className="reveal mb-8 flex flex-wrap items-end justify-between gap-4 lg:mb-10">
            <h2 className="text-4xl md:text-5xl">Shop by category</h2>
            <Link href="/shop" className="group inline-flex items-center gap-2 font-display text-lg text-leaf underline decoration-leaf underline-offset-[7px] md:text-xl">
              Shop all products
              <ArrowRight className="size-5 transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
            </Link>
          </div>
          <ul className="stagger grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-[1.48fr_1fr_1fr_1fr] lg:gap-5">
            {categories.map((category, index) => (
              <li key={category.slug} className={index === 0 ? "col-span-2 sm:col-span-3 lg:col-span-1 lg:row-span-2" : undefined}>
                <Link
                  href={`/shop?category=${category.slug}`}
                  className={CARD}
                >
                  <span className={`zoom-frame relative block ${index === 0 ? "aspect-[16/10] lg:aspect-auto lg:flex-1" : "aspect-[7/6]"}`}>
                    {category.imageUrl ? (
                      <Image
                        src={category.imageUrl}
                        alt=""
                        fill
                        sizes={index === 0 ? "(min-width: 1024px) 32vw, 100vw" : "(min-width: 1024px) 22vw, (min-width: 640px) 32vw, 48vw"}
                        className="object-cover"
                      />
                    ) : null}
                  </span>
                  <span className="flex items-center justify-between gap-3 px-3.5 py-3 font-display text-base sm:text-lg lg:px-5 lg:py-4 lg:text-xl">
                    {category.name}
                    <ArrowRight className="size-5 shrink-0 text-leaf transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Lower sections arrive one after another; each shows a placeholder until its data is ready. */}
      <Suspense fallback={<SectionSkeleton />}>
        <FeaturedSection />
      </Suspense>
      <Suspense fallback={<SectionSkeleton cards={3} />}>
        <LowerSections promos={promos} />
      </Suspense>

      {/* Common questions */}
      <section id="faq" aria-labelledby="faq-heading" className="accordion container-page max-w-4xl scroll-mt-24 py-14 lg:py-20">
        <h2 id="faq-heading" className="reveal mb-6 text-4xl md:text-5xl lg:mb-8">
          Common questions
        </h2>
        {faqs.map((faq) => (
          <details key={faq.question} className="border-b border-line first-of-type:border-t">
            <summary className="min-h-14 py-4 font-display text-lg md:text-xl">{faq.question}</summary>
            <p className="max-w-2xl pb-5 pl-6 text-ink-soft">{faq.answer}</p>
          </details>
        ))}
        <p className="mt-6 text-sm text-ink-soft">
          Something else?{" "}
          <Link href="/order-tracking" className="font-semibold text-ink underline decoration-leaf decoration-2 underline-offset-[6px]">
            Track an order
          </Link>{" "}
          or{" "}
          <Link href="/custom-order" className="font-semibold text-ink underline decoration-leaf decoration-2 underline-offset-[6px]">
            send us a request
          </Link>
          .
        </p>
      </section>
    </>
  );
}

/** Stand-in for a home section that is still loading: a heading bar and a row of cards. */
function SectionSkeleton({ cards = 4 }: { cards?: number }) {
  return (
    <div className="container-page py-14 lg:py-20" role="status" aria-busy="true">
      <span className="visually-hidden">Loading</span>
      <div className="skeleton mb-8 h-11 w-72 max-w-full rounded-sm lg:mb-10" />
      <ProductGridSkeleton count={cards} className={cards === 3 ? "grid gap-4 sm:grid-cols-3 lg:gap-5" : undefined} />
    </div>
  );
}

async function FeaturedSection() {
  const [settings, featured] = await Promise.all([getSettings(), featuredProducts(8)]);
  // The first featured piece gets the spotlight when there are enough others to fill the row under it.
  const spotlight = featured.length >= 5 ? featured[0] : null;

  return (
    <>
      {/* Featured: one spotlight piece with its price, then four supporting pieces */}
      {featured.length ? (
        <section className="defer container-page py-14 lg:py-20">
          <SectionHeading title="Featured pieces" href="/shop" linkLabel="Shop all products" />
          {spotlight ? (
            <article className="reveal group relative grid overflow-hidden rounded-sm border border-line bg-card shadow-[0_1px_2px_rgb(23_19_15/0.06)] lg:grid-cols-[1.25fr_1fr]">
              <div className="zoom-frame relative aspect-[4/3] lg:aspect-auto lg:min-h-[30rem]">
                {spotlight.images[0] ? (
                  <Image
                    src={spotlight.images[0].url}
                    alt={spotlight.images[0].alt}
                    fill
                    sizes="(min-width: 1024px) 50vw, 100vw"
                    placeholder={spotlight.images[0].blurDataUrl ? "blur" : "empty"}
                    blurDataURL={spotlight.images[0].blurDataUrl ?? undefined}
                    className="object-cover"
                  />
                ) : null}
              </div>
              <div className="flex flex-col justify-center p-6 sm:p-9 lg:p-12">
                {spotlight.category ? <p className="text-xs font-semibold uppercase tracking-[0.22em] text-leaf">{spotlight.category.name}</p> : null}
                <h3 className="mt-3 text-3xl md:text-[2.6rem]">
                  <Link href={`/products/${spotlight.slug}`} className="after:absolute after:inset-0 after:content-['']">
                    {spotlight.name}
                  </Link>
                </h3>
                {spotlight.shortDescription ? <p className="mt-4 max-w-md text-lg text-ink-soft">{spotlight.shortDescription}</p> : null}
                <Price
                  price={spotlight.price}
                  salePrice={spotlight.salePrice}
                  preorderPrice={spotlight.preorderPrice}
                  isPreorder={spotlight.preorderEnabled}
                  currency={settings.currency}
                  locale={settings.locale}
                  size="lg"
                  className="mt-5"
                />
                <span className="mt-7 inline-flex min-h-13 items-center gap-3 self-start rounded-sm bg-leaf px-7 py-3.5 font-semibold text-paper transition-colors group-hover:bg-leaf-deep">
                  View product
                  <ArrowRight className="size-5 transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
                </span>
              </div>
            </article>
          ) : null}
          <ProductGrid products={spotlight ? featured.slice(1, 5) : featured} className="stagger mt-10 grid grid-cols-2 gap-x-4 gap-y-10 max-[340px]:grid-cols-1 lg:grid-cols-4 lg:gap-x-6" />
        </section>
      ) : null}

    </>
  );
}

async function LowerSections({ promos }: { promos: Awaited<ReturnType<typeof homeBanners>> }) {
  const [settings, sellers, customizable, preorders, collections, reviews] = await Promise.all([
    getSettings(),
    bestSellers(4),
    customizableProducts(12),
    preorderProducts(4),
    getCollections(),
    latestReviews(3),
  ]);
  const steps = [
    { title: "Choose a piece", body: "Pick from the shop, or ask for something that is not listed." },
    { title: "Send your details", body: "Add names, dates, messages or your own photos on the product page." },
    { title: "We make it for you", body: "The piece is built around what you sent." },
  ];

  return (
    <>
      {/* How personalisation works */}
      {customizable.length ? (
        <section className="defer border-y border-line bg-[#f3e6cb] py-14 lg:py-20">
          <div className="container-page">
            <SectionHeading title="How personalisation works" href="/customized" linkLabel="See customizable pieces" />
            <ol className="stagger grid gap-4 sm:grid-cols-3 lg:gap-5">
              {steps.map((step, index) => (
                <li key={step.title} className="flex gap-4 rounded-sm border border-line bg-paper p-5 sm:flex-col sm:p-7">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-leaf font-display text-xl text-paper" aria-hidden="true">
                    {index + 1}
                  </span>
                  <div>
                    <h3 className="text-xl md:text-2xl">{step.title}</h3>
                    <p className="mt-2 text-ink-soft">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
            {/* The two ways to order something personal */}
            <div className="reveal mt-7 grid gap-4 sm:grid-cols-2 lg:mt-9">
              <Link href="/customized" className="group flex items-center justify-between gap-4 rounded-sm bg-leaf p-5 text-paper transition-colors hover:bg-leaf-deep sm:p-6">
                <span>
                  <span className="block font-display text-xl md:text-2xl">Personalise a listed piece</span>
                  <span className="mt-1 block text-sm text-paper/85">Pick a piece and add your details on its page.</span>
                </span>
                <ArrowRight className="size-5 shrink-0 transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
              </Link>
              <Link href="/custom-order" className="group flex items-center justify-between gap-4 rounded-sm border border-ink bg-paper p-5 transition-colors hover:border-leaf sm:p-6">
                <span>
                  <span className="block font-display text-xl md:text-2xl">Request a custom quote</span>
                  <span className="mt-1 block text-sm text-ink-soft">Describe an idea that is not in the shop. Asking is free.</span>
                </span>
                <ArrowRight className="size-5 shrink-0 text-leaf transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      ) : null}

      {/* Best sellers: real sales only */}
      {sellers.length ? (
        <section className="defer container-page pb-16 lg:pb-24">
          <SectionHeading title="Most ordered" href="/shop?sort=popular" />
          <ProductGrid products={sellers} />
        </section>
      ) : null}

      {/* Pre-orders */}
      {preorders.length ? (
        <section className="defer border-y border-line bg-bone/50 py-16 lg:py-24">
          <div className="container-page">
            <SectionHeading title="Reserve before it is made" href="/shop?availability=pre-order" />
            <p className="-mt-4 mb-9 max-w-2xl text-ink-soft">
              These pieces are not ready yet. Each product page shows its expected date and what is charged today.
            </p>
            <ProductGrid products={preorders} />
          </div>
        </section>
      ) : null}

      {/* Promotional banners */}
      {promos.length ? (
        <section className="defer container-page grid gap-5 py-16 md:grid-cols-2">
          {promos.map((promo) => (
            <div key={promo.id} className="relative flex min-h-72 flex-col justify-end overflow-hidden rounded-sm bg-walnut p-8 text-paper">
              {promo.imageUrl ? <Image src={promo.imageUrl} alt="" fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover opacity-55" /> : null}
              <div className="relative">
                {promo.eyebrow ? <p className="eyebrow text-brass-soft">{promo.eyebrow}</p> : null}
                <h2 className="mt-2 text-3xl">{promo.title}</h2>
                {promo.body ? <p className="mt-2 max-w-md text-paper/85">{promo.body}</p> : null}
                {promo.ctaHref ? (
                  <ButtonLink href={promo.ctaHref} variant="light" className="mt-5">
                    {promo.ctaLabel ?? "Learn more"}
                  </ButtonLink>
                ) : null}
              </div>
            </div>
          ))}
        </section>
      ) : null}

      {/* Collections */}
      {collections.length ? (
        <section className="defer bg-card py-14 lg:py-20">
          <div className="container-page">
            <SectionHeading title="Collections" href="/collections" linkLabel="All collections" />
            {/* Phones: compact rows so every collection and its whole photo is visible. Wide screens: three tall cards. */}
            <ul className="stagger grid gap-3 md:grid-cols-3 md:gap-5">
              {collections.slice(0, 3).map((collection) => (
                <li key={collection.slug}>
                  <Link href={`/collections/${collection.slug}`} className={`${CARD} max-md:flex-row`}>
                    <span className="zoom-frame relative block aspect-[4/5] w-[36%] shrink-0 md:w-auto">
                      {collection.imageUrl ? <Image src={collection.imageUrl} alt="" fill sizes="(min-width: 768px) 33vw, 36vw" className="object-cover" /> : null}
                    </span>
                    <span className="flex flex-1 items-center justify-between gap-3 px-4 py-3.5 lg:px-5 lg:py-4">
                      <span>
                        <span className="block font-display text-lg lg:text-xl">{collection.name}</span>
                        <span className="block text-sm text-muted">
                          {collection._count.products} {collection._count.products === 1 ? "piece" : "pieces"}
                        </span>
                      </span>
                      <ArrowRight className="size-5 shrink-0 text-leaf transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {/* Brand introduction: only what the business has written */}
      {settings.brandStory ? (
      <section className="defer border-t border-line bg-bone/50 py-16 lg:py-24">
        <div className="container-page grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div>
            <p className="eyebrow">About {settings.storeName}</p>
            <h2 className="mt-3 text-3xl md:text-[2.6rem]">Decor and keepsakes that carry a name.</h2>
          </div>
          <div className="space-y-5 text-lg text-ink-soft">
            {settings.brandStory.split(/\n{2,}/).map((paragraph) => <p key={paragraph.slice(0, 40)}>{paragraph}</p>)}
            <div className="flex flex-wrap gap-x-6 gap-y-3 pt-2 text-base">
              <ButtonLink href="/quality" variant="link">
                Quality &amp; craftsmanship
              </ButtonLink>
              <ButtonLink href="/custom-order" variant="link">
                Request a custom order
              </ButtonLink>
            </div>
          </div>
        </div>
      </section>
      ) : null}

      {/* Reviews: approved customer reviews only */}
      {reviews.length ? (
        <section className="defer container-page py-16 lg:py-24">
          <SectionHeading title="From our customers" />
          <ul className="grid gap-5 md:grid-cols-3">
            {reviews.map((review) => (
              <li key={review.id} className="flex flex-col rounded-sm border border-line bg-card p-6">
                <p className="flex gap-0.5 text-brass" role="img" aria-label={`${review.rating} out of 5 stars`}>
                  {Array.from({ length: 5 }, (_, index) => (
                    <Star key={index} className="size-4" fill={index < review.rating ? "currentColor" : "none"} aria-hidden="true" />
                  ))}
                </p>
                {review.title ? <h3 className="mt-3 font-sans text-base font-semibold">{review.title}</h3> : null}
                <p className="mt-2 flex-1 text-ink-soft">{review.body}</p>
                <p className="mt-4 text-sm text-muted">
                  {review.authorName}
                  {review.isVerified ? " · Verified purchase" : ""} ·{" "}
                  <Link href={`/products/${review.product.slug}`} className="underline underline-offset-4">
                    {review.product.name}
                  </Link>
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
