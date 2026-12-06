import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Price } from "@/components/store/price";
import { QuickView } from "@/components/store/quick-view";
import { availabilityLabel, availabilityOf, type ProductCardData } from "@/services/catalog";
import { getSettings } from "@/services/settings";
import { formatDate } from "@/lib/utils";

type Props = {
  product: ProductCardData;
  /** Set on the first row of a listing so those images load eagerly. */
  eager?: boolean;
  sizes?: string;
  /** Large showcase tile: the image fills whatever height the grid cell has. */
  tall?: boolean;
};

export async function ProductCard({ product, eager = false, sizes = "(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw", tall = false }: Props) {
  const settings = await getSettings();
  const [primary, secondary] = product.images;
  const availability = availabilityOf(product);
  const onSale = product.salePrice != null && product.price != null && product.salePrice < product.price;
  const needsChoices = product.isCustomizable || product.variants.length > 0;

  return (
    <article className="group relative flex h-full flex-col">
      <div className={`zoom-frame relative rounded-sm ${tall ? "aspect-square sm:aspect-[4/3] lg:aspect-auto lg:flex-1" : "aspect-[4/5]"}`}>
        {primary ? (
          <Image
            src={primary.url}
            alt={primary.alt}
            fill
            sizes={sizes}
            loading={eager ? "eager" : "lazy"}
            placeholder={primary.blurDataUrl ? "blur" : "empty"}
            blurDataURL={primary.blurDataUrl ?? undefined}
            className="object-cover"
          />
        ) : null}
        {secondary ? (
          <Image
            src={secondary.url}
            alt=""
            fill
            sizes={sizes}
            loading="lazy"
            className="object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100 max-md:hidden"
          />
        ) : null}

        <div className="absolute left-2.5 top-2.5 flex flex-col items-start gap-1.5">
          {availability === "PREORDER" ? <Badge tone="ink">Pre-order</Badge> : null}
          {availability === "OUT_OF_STOCK" ? <Badge tone="ink">Sold out</Badge> : null}
          {onSale ? <Badge tone="brass">Sale</Badge> : null}
          {product.isPremium ? <Badge>Premium</Badge> : null}
          {product.isLimitedEdition ? <Badge>Limited edition</Badge> : null}
          {product.isCustomizable ? <Badge>Personalised</Badge> : null}
        </div>

        <div className="absolute inset-x-2.5 bottom-2.5 opacity-0 transition-opacity duration-200 group-focus-within:opacity-100 group-hover:opacity-100 max-md:hidden">
          <QuickView
            product={{
              id: product.id,
              slug: product.slug,
              name: product.name,
              shortDescription: product.shortDescription,
              price: product.price,
              salePrice: product.salePrice,
              preorderPrice: product.preorderPrice,
              isPreorder: product.preorderEnabled,
              expected: product.preorderAvailableAt ? formatDate(product.preorderAvailableAt, settings.locale) : null,
              image: primary ? { url: primary.url, alt: primary.alt, width: primary.width ?? 800, height: primary.height ?? 1000 } : null,
              availability: availabilityLabel[availability],
              canAdd: !needsChoices && availability !== "PRICE_ON_REQUEST" && availability !== "OUT_OF_STOCK",
              needsChoices,
            }}
            currency={settings.currency}
            locale={settings.locale}
          />
        </div>
      </div>

      <div className={`mt-3.5 flex flex-col gap-1 ${tall ? "" : "flex-1"}`}>
        {product.category ? <p className="text-xs uppercase tracking-[0.16em] text-muted">{product.category.name}</p> : null}
        <h3 className="font-sans text-[1.02rem] font-semibold leading-snug tracking-normal">
          {/* The stretched link makes the whole card clickable while the quick-view button stays on top. */}
          <Link href={`/products/${product.slug}`} className="after:absolute after:inset-0 after:content-[''] hover:underline hover:decoration-brass hover:underline-offset-4">
            {product.name}
          </Link>
        </h3>
        <Price
          price={product.price}
          salePrice={product.salePrice}
          preorderPrice={product.preorderPrice}
          isPreorder={product.preorderEnabled}
          currency={settings.currency}
          locale={settings.locale}
          className="mt-auto pt-1"
        />
      </div>
    </article>
  );
}

export function ProductGrid({ products, eagerCount = 0, className }: { products: ProductCardData[]; eagerCount?: number; className?: string }) {
  return (
    <ul className={className ?? "stagger grid grid-cols-2 gap-x-4 gap-y-10 max-[340px]:grid-cols-1 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6"}>
      {products.map((product, index) => (
        <li key={product.id}>
          <ProductCard product={product} eager={index < eagerCount} />
        </li>
      ))}
    </ul>
  );
}

/** Card-shaped placeholders in the same grid as ProductGrid, shown while products load. */
export function ProductGridSkeleton({ count = 4, className = "grid grid-cols-2 gap-x-4 gap-y-10 max-[340px]:grid-cols-1 lg:grid-cols-4 lg:gap-x-6" }: { count?: number; className?: string }) {
  return (
    <div className={className} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div key={index}>
          <div className="skeleton aspect-[4/5] rounded-sm" />
          <div className="skeleton mt-4 h-3 w-1/3 rounded-sm" />
          <div className="skeleton mt-2.5 h-4 w-4/5 rounded-sm" />
          <div className="skeleton mt-2.5 h-4 w-1/4 rounded-sm" />
        </div>
      ))}
    </div>
  );
}
