import { ProductGridSkeleton } from "@/components/store/product-card";

/** Shop page outline shown while products load: same layout as the real page, so nothing jumps when it arrives. */
export default function ShopLoading() {
  return (
    <div className="container-page py-10 lg:py-14" role="status" aria-busy="true">
      <span className="visually-hidden">Loading products</span>
      <div className="skeleton h-4 w-32 rounded-sm" />
      <div className="skeleton mt-4 h-12 w-64 max-w-full rounded-sm" />
      <div className="mt-10 grid gap-10 lg:grid-cols-[16rem_1fr]">
        <div className="space-y-5">
          <div className="skeleton h-12 rounded-md" />
          <div className="skeleton h-12 rounded-md lg:h-72" />
        </div>
        <ProductGridSkeleton count={6} className="grid grid-cols-2 gap-x-4 gap-y-10 max-[340px]:grid-cols-1 md:grid-cols-3 lg:grid-cols-2 lg:gap-x-6 xl:grid-cols-3" />
      </div>
    </div>
  );
}
