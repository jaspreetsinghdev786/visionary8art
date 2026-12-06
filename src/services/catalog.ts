import "server-only";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";

const PUBLISHED = { status: "PUBLISHED" } as const;

export const cardSelect = {
  id: true,
  slug: true,
  name: true,
  shortDescription: true,
  price: true,
  salePrice: true,
  isPremium: true,
  isLimitedEdition: true,
  isCustomizable: true,
  preorderEnabled: true,
  preorderPrice: true,
  preorderAvailableAt: true,
  createdAt: true,
  category: { select: { name: true, slug: true } },
  images: {
    orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
    take: 2,
    select: { url: true, thumbUrl: true, alt: true, width: true, height: true, blurDataUrl: true },
  },
  inventory: { select: { quantity: true, isTracked: true, variantId: true } },
  variants: { where: { isActive: true }, select: { id: true }, take: 1 },
} satisfies Prisma.ProductSelect;

export type ProductCardData = Prisma.ProductGetPayload<{ select: typeof cardSelect }>;

export type Availability = "PRICE_ON_REQUEST" | "PREORDER" | "MADE_TO_ORDER" | "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";

type AvailabilityInput = {
  price: number | null;
  salePrice: number | null;
  preorderEnabled: boolean;
  inventory: { quantity: number; isTracked: boolean; lowStockThreshold?: number }[];
};

/** A pre-order product is never reported as in stock. */
export function availabilityOf(product: AvailabilityInput): Availability {
  if (product.preorderEnabled) return "PREORDER";
  if (product.price == null && product.salePrice == null) return "PRICE_ON_REQUEST";
  const tracked = product.inventory.filter((row) => row.isTracked);
  if (tracked.length < product.inventory.length || product.inventory.length === 0) return "MADE_TO_ORDER";
  const total = tracked.reduce((sum, row) => sum + row.quantity, 0);
  if (total <= 0) return "OUT_OF_STOCK";
  const threshold = Math.max(...tracked.map((row) => row.lowStockThreshold ?? 2));
  return total <= threshold ? "LOW_STOCK" : "IN_STOCK";
}

export const availabilityLabel: Record<Availability, string> = {
  PRICE_ON_REQUEST: "Price on request",
  PREORDER: "Pre-order",
  MADE_TO_ORDER: "Made to order",
  IN_STOCK: "In stock",
  LOW_STOCK: "Low stock",
  OUT_OF_STOCK: "Sold out",
};

export type ProductQuery = {
  q?: string;
  category?: string;
  collection?: string;
  min?: number;
  max?: number;
  availability?: "in-stock" | "pre-order" | "made-to-order";
  premium?: boolean;
  customizable?: boolean;
  limited?: boolean;
  sort?: "newest" | "popular" | "price-asc" | "price-desc";
  page?: number;
  perPage?: number;
};

export async function listProducts(query: ProductQuery = {}) {
  const perPage = query.perPage ?? 12;
  const page = Math.max(1, query.page ?? 1);
  const and: Prisma.ProductWhereInput[] = [PUBLISHED];

  if (query.q) {
    const q = query.q.slice(0, 80);
    and.push({
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { shortDescription: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
        { sku: { contains: q, mode: "insensitive" } },
        { category: { name: { contains: q, mode: "insensitive" } } },
      ],
    });
  }
  if (query.category) and.push({ category: { slug: query.category } });
  if (query.collection) and.push({ collections: { some: { collection: { slug: query.collection, isActive: true } } } });
  if (query.premium) and.push({ isPremium: true });
  if (query.customizable) and.push({ isCustomizable: true });
  if (query.limited) and.push({ isLimitedEdition: true });

  if (query.min != null || query.max != null) {
    const range = { gte: query.min, lte: query.max };
    and.push({ OR: [{ salePrice: range }, { salePrice: null, price: range }] });
  }

  if (query.availability === "pre-order") and.push({ preorderEnabled: true });
  if (query.availability === "in-stock") {
    and.push({ preorderEnabled: false, inventory: { some: { isTracked: true, quantity: { gt: 0 } } } });
  }
  if (query.availability === "made-to-order") {
    and.push({ preorderEnabled: false, inventory: { some: { isTracked: false } } });
  }

  const orderBy: Prisma.ProductOrderByWithRelationInput[] =
    query.sort === "price-asc"
      ? [{ price: { sort: "asc", nulls: "last" } }]
      : query.sort === "price-desc"
        ? [{ price: { sort: "desc", nulls: "last" } }]
        : query.sort === "popular"
          ? [{ soldCount: "desc" }, { createdAt: "desc" }]
          : [{ createdAt: "desc" }, { name: "asc" }];

  const where = { AND: and };
  const [items, total] = await Promise.all([
    db.product.findMany({ where, orderBy, select: cardSelect, skip: (page - 1) * perPage, take: perPage }),
    db.product.count({ where }),
  ]);
  return { items, total, page, pages: Math.max(1, Math.ceil(total / perPage)) };
}

export function featuredProducts(take = 6) {
  return db.product.findMany({ where: { ...PUBLISHED, isFeatured: true }, select: cardSelect, orderBy: { updatedAt: "desc" }, take });
}

export function newArrivals(take = 4) {
  return db.product.findMany({ where: PUBLISHED, select: cardSelect, orderBy: [{ createdAt: "desc" }, { sku: "desc" }], take });
}

/** Ranked by real units sold. Empty until the store has sales. */
export function bestSellers(take = 4) {
  return db.product.findMany({ where: { ...PUBLISHED, soldCount: { gt: 0 } }, select: cardSelect, orderBy: { soldCount: "desc" }, take });
}

export function customizableProducts(take = 4) {
  return db.product.findMany({ where: { ...PUBLISHED, isCustomizable: true }, select: cardSelect, orderBy: { sku: "asc" }, take });
}

export function preorderProducts(take = 4) {
  return db.product.findMany({ where: { ...PUBLISHED, preorderEnabled: true }, select: cardSelect, orderBy: { preorderAvailableAt: "asc" }, take });
}

export function premiumProducts(take = 12) {
  return db.product.findMany({ where: { ...PUBLISHED, isPremium: true }, select: cardSelect, orderBy: { updatedAt: "desc" }, take });
}

export function getCategories() {
  return db.category.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, slug: true, name: true, description: true, imageUrl: true, _count: { select: { products: { where: PUBLISHED } } } },
  });
}

export function getCollections() {
  return db.collection.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      imageUrl: true,
      isExclusive: true,
      isLimitedEdition: true,
      _count: { select: { products: { where: { product: PUBLISHED } } } },
    },
  });
}

export function getProductBySlug(slug: string) {
  return db.product.findFirst({
    where: { slug, ...PUBLISHED },
    include: {
      category: true,
      images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }] },
      variants: { where: { isActive: true }, orderBy: { sortOrder: "asc" }, include: { inventory: true } },
      inventory: true,
      customizationFields: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        include: { options: { where: { isActive: true }, orderBy: { sortOrder: "asc" } } },
      },
      reviews: { where: { status: "APPROVED" }, orderBy: { createdAt: "desc" }, take: 20 },
    },
  });
}

export type ProductDetail = NonNullable<Awaited<ReturnType<typeof getProductBySlug>>>;

export function relatedProducts(productId: string, categoryId: string | null, take = 4) {
  return db.product.findMany({
    where: { ...PUBLISHED, id: { not: productId }, ...(categoryId ? { categoryId } : {}) },
    select: cardSelect,
    orderBy: { soldCount: "desc" },
    take,
  });
}

export function homeBanners() {
  return db.banner.findMany({ where: { isActive: true }, orderBy: [{ placement: "asc" }, { sortOrder: "asc" }] });
}

/** Published, approved reviews for the homepage. Empty until real customers leave them. */
export function latestReviews(take = 3) {
  return db.review.findMany({
    where: { status: "APPROVED", product: PUBLISHED },
    orderBy: { createdAt: "desc" },
    take,
    select: { id: true, authorName: true, rating: true, title: true, body: true, isVerified: true, product: { select: { name: true, slug: true } } },
  });
}
