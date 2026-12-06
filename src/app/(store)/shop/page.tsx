import type { Metadata } from "next";
import Link from "next/link";
import { Button, buttonStyles } from "@/components/ui/button";
import { ProductGrid } from "@/components/store/product-card";
import { getCategories, listProducts, type ProductQuery } from "@/services/catalog";
import { getSettings } from "@/services/settings";
import { parseMoney } from "@/lib/utils";

type Search = Record<string, string | string[] | undefined>;

const sorts = [
  { value: "newest", label: "Newest" },
  { value: "popular", label: "Most popular" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
] as const;

const availabilities = [
  { value: "", label: "Any availability" },
  { value: "in-stock", label: "In stock" },
  { value: "made-to-order", label: "Made to order" },
  { value: "pre-order", label: "Pre-order" },
] as const;

function one(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value)?.trim() || undefined;
}

function readQuery(search: Search): ProductQuery & { raw: Record<string, string> } {
  const sort = sorts.find((option) => option.value === one(search.sort))?.value;
  const availability = availabilities.find((option) => option.value && option.value === one(search.availability))?.value as ProductQuery["availability"];
  const raw: Record<string, string> = {};
  for (const key of ["q", "category", "min", "max", "availability", "sort", "premium", "customizable"]) {
    const value = one(search[key]);
    if (value) raw[key] = value;
  }
  return {
    q: one(search.q),
    category: one(search.category),
    min: parseMoney(one(search.min) ?? "") ?? undefined,
    max: parseMoney(one(search.max) ?? "") ?? undefined,
    availability,
    premium: one(search.premium) === "1" || undefined,
    customizable: one(search.customizable) === "1" || undefined,
    sort,
    page: Number.parseInt(one(search.page) ?? "1", 10) || 1,
    raw,
  };
}

export async function generateMetadata({ searchParams }: { searchParams: Promise<Search> }): Promise<Metadata> {
  const search = await searchParams;
  const slug = one(search.category);
  const category = slug ? (await getCategories()).find((candidate) => candidate.slug === slug) : null;
  const filtered = Object.keys(search).some((key) => key !== "category");
  return {
    title: category ? category.name : "Shop all",
    description: category?.description ?? "Browse every Visionary8Art piece: wall art, key holders, clocks, signs, keychains, jewellery and gifts.",
    alternates: { canonical: category ? `/shop?category=${category.slug}` : "/shop" },
    // Filtered and paginated views are for visitors, not for the index.
    robots: filtered ? { index: false, follow: true } : undefined,
  };
}

export default async function ShopPage({ searchParams }: { searchParams: Promise<Search> }) {
  const query = readQuery(await searchParams);
  const [result, categories, settings] = await Promise.all([listProducts(query), getCategories(), getSettings()]);
  const active = categories.find((category) => category.slug === query.category);
  const hasFilters = Object.keys(query.raw).some((key) => key !== "sort");

  // Each active filter as a chip that links to the same view without it.
  const without = (...keys: string[]) => {
    const params = new URLSearchParams(query.raw);
    for (const key of keys) params.delete(key);
    const text = params.toString();
    return text ? `/shop?${text}` : "/shop";
  };
  const chips = [
    query.q ? { label: `Search: ${query.q}`, href: without("q") } : null,
    active ? { label: active.name, href: without("category") } : null,
    query.raw.min || query.raw.max ? { label: `Price: ${query.raw.min ?? "0"} to ${query.raw.max ?? "any"}`, href: without("min", "max") } : null,
    query.availability ? { label: availabilities.find((option) => option.value === query.availability)!.label, href: without("availability") } : null,
    query.customizable ? { label: "Can be personalised", href: without("customizable") } : null,
    query.premium ? { label: "Premium collection", href: without("premium") } : null,
  ].filter((chip) => chip !== null);

  const pageHref = (page: number) => {
    const params = new URLSearchParams(query.raw);
    if (page > 1) params.set("page", String(page));
    const text = params.toString();
    return text ? `/shop?${text}` : "/shop";
  };

  return (
    <div className="container-page py-10 lg:py-14">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link href="/" className="hover:underline">
          Home
        </Link>{" "}
        / {active ? <Link href="/shop" className="hover:underline">Shop</Link> : "Shop"}
        {active ? ` / ${active.name}` : ""}
      </nav>
      <h1 className="mt-3 text-4xl md:text-5xl">{active?.name ?? (query.q ? `Results for “${query.q}”` : "Shop all")}</h1>
      {active?.description ? <p className="mt-3 max-w-2xl text-ink-soft">{active.description}</p> : null}

      <div className="mt-10 grid gap-10 lg:grid-cols-[16rem_1fr]">
        {/* Plain GET form: filters work without JavaScript and every view has a shareable URL. */}
        <form method="get" action="/shop" className="space-y-5 lg:sticky lg:top-28 lg:self-start" aria-label="Filter products">
          <div id="search">
            <label htmlFor="q" className="label">
              Search
            </label>
            <input id="q" name="q" type="search" defaultValue={query.q} className="input" enterKeyHint="search" />
          </div>

          {/* Collapsed on phones so products are not pushed a full screen down; always open on wide screens (see .filters). */}
          <details className="filters group" open={hasFilters}>
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between rounded-md border border-line bg-card px-4 text-sm font-semibold [&::-webkit-details-marker]:hidden">
              Filters and sorting
              <span aria-hidden="true" className="text-lg leading-none transition-transform group-open:rotate-45">
                +
              </span>
            </summary>
            <div className="space-y-5 pt-5 lg:pt-0">
          <div>
            <label htmlFor="category" className="label">
              Category
            </label>
            <select id="category" name="category" defaultValue={query.category ?? ""} className="input">
              <option value="">All categories</option>
              {categories.map((category) => (
                <option key={category.slug} value={category.slug}>
                  {category.name} ({category._count.products})
                </option>
              ))}
            </select>
          </div>

          <fieldset>
            <legend className="label">Price ({settings.currency})</legend>
            <div className="flex items-center gap-2">
              <label htmlFor="min" className="visually-hidden">
                Minimum price
              </label>
              <input id="min" name="min" inputMode="decimal" placeholder="Min" defaultValue={query.raw.min} className="input" />
              <span aria-hidden="true">–</span>
              <label htmlFor="max" className="visually-hidden">
                Maximum price
              </label>
              <input id="max" name="max" inputMode="decimal" placeholder="Max" defaultValue={query.raw.max} className="input" />
            </div>
          </fieldset>

          <div>
            <label htmlFor="availability" className="label">
              Availability
            </label>
            <select id="availability" name="availability" defaultValue={query.availability ?? ""} className="input">
              {availabilities.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2.5">
            <label className="flex items-center gap-2.5 text-sm font-medium text-ink-soft">
              <input type="checkbox" name="customizable" value="1" defaultChecked={query.customizable} />
              Can be personalised
            </label>
            <label className="flex items-center gap-2.5 text-sm font-medium text-ink-soft">
              <input type="checkbox" name="premium" value="1" defaultChecked={query.premium} />
              Premium collection
            </label>
          </div>

          <div>
            <label htmlFor="sort" className="label">
              Sort by
            </label>
            <select id="sort" name="sort" defaultValue={query.sort ?? "newest"} className="input">
              {sorts.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-2">
            <Button type="submit" className="flex-1">
              Apply
            </Button>
            {hasFilters ? (
              <Link href="/shop" className={buttonStyles({ variant: "outline" })}>
                Clear
              </Link>
            ) : null}
          </div>
            </div>
          </details>
        </form>

        <section aria-label="Products">
          <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-2">
            <p className="text-sm font-medium text-ink-soft" role="status">
              {result.total} {result.total === 1 ? "piece" : "pieces"}
              {result.pages > 1 ? `, page ${result.page} of ${result.pages}` : ""}
            </p>
            {chips.length ? (
              <ul className="flex flex-wrap gap-2" aria-label="Active filters">
                {chips.map((chip) => (
                  <li key={chip.label}>
                    <Link href={chip.href} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-card px-3 text-sm hover:border-ink">
                      <span className="visually-hidden">Remove filter: </span>
                      {chip.label}
                      <span aria-hidden="true">×</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          {result.items.length ? (
            <ProductGrid products={result.items} eagerCount={3} className="grid grid-cols-2 gap-x-4 gap-y-10 max-[340px]:grid-cols-1 md:grid-cols-3 lg:grid-cols-2 lg:gap-x-6 xl:grid-cols-3" />
          ) : (
            <div className="rounded-sm border border-line bg-card p-10 text-center">
              <h2 className="text-2xl">Nothing matches those filters</h2>
              <p className="mt-2 text-ink-soft">Try fewer filters, or tell us what you have in mind and we will quote it.</p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link href="/shop" className={buttonStyles({ variant: "outline" })}>
                  Clear filters
                </Link>
                <Link href="/custom-order" className={buttonStyles()}>
                  Request a custom order
                </Link>
              </div>
            </div>
          )}

          {result.pages > 1 ? (
            <nav aria-label="Pagination" className="mt-12 flex flex-wrap items-center justify-center gap-2">
              {result.page > 1 ? (
                <Link href={pageHref(result.page - 1)} rel="prev" className={buttonStyles({ variant: "outline", size: "sm" })}>
                  Previous
                </Link>
              ) : null}
              {Array.from({ length: result.pages }, (_, index) => index + 1).map((page) => (
                <Link
                  key={page}
                  href={pageHref(page)}
                  aria-current={page === result.page ? "page" : undefined}
                  aria-label={`Page ${page}`}
                  className={buttonStyles({ variant: page === result.page ? "primary" : "ghost", size: "sm" })}
                >
                  {page}
                </Link>
              ))}
              {result.page < result.pages ? (
                <Link href={pageHref(result.page + 1)} rel="next" className={buttonStyles({ variant: "outline", size: "sm" })}>
                  Next
                </Link>
              ) : null}
            </nav>
          ) : null}
        </section>
      </div>
    </div>
  );
}
