import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ButtonLink } from "@/components/ui/button";
import { ProductGrid } from "@/components/store/product-card";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { cardSelect } from "@/services/catalog";

export const metadata: Metadata = { title: "Wishlist" };

export default async function WishlistPage({ searchParams }: { searchParams: Promise<{ add?: string }> }) {
  const user = await requireUser("/account/wishlist");

  // Arriving from "Add to wishlist" after signing in: save that piece, then show the list.
  const { add } = await searchParams;
  if (add) {
    const product = await db.product.findFirst({ where: { id: add, status: "PUBLISHED" }, select: { id: true } });
    if (product) {
      await db.wishlist.upsert({ where: { userId_productId: { userId: user.id, productId: product.id } }, create: { userId: user.id, productId: product.id }, update: {} });
    }
    redirect("/account/wishlist");
  }

  const saved = await db.wishlist.findMany({
    where: { userId: user.id, product: { status: "PUBLISHED" } },
    orderBy: { createdAt: "desc" },
    select: { product: { select: cardSelect } },
  });

  return (
    <div>
      <h1 className="text-4xl md:text-5xl">Wishlist</h1>
      {saved.length ? (
        <div className="mt-8">
          <ProductGrid products={saved.map((row) => row.product)} className="grid grid-cols-2 gap-x-4 gap-y-10 max-[340px]:grid-cols-1 md:grid-cols-3 lg:gap-x-6" />
        </div>
      ) : (
        <div className="mt-8 rounded-sm border border-line bg-card p-8">
          <p className="text-ink-soft">Nothing saved yet. Use &ldquo;Add to wishlist&rdquo; on any product page.</p>
          <ButtonLink href="/shop" className="mt-4">
            Shop all
          </ButtonLink>
        </div>
      )}
    </div>
  );
}
