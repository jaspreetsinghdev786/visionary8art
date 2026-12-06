/** Product page outline shown while the piece loads: photo on one side, title, price and button on the other. */
export default function ProductLoading() {
  return (
    <div className="container-page py-8 lg:py-12" role="status" aria-busy="true">
      <span className="visually-hidden">Loading product</span>
      <div className="skeleton h-4 w-48 rounded-sm" />
      <div className="mt-6 grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
        <div className="skeleton aspect-[4/5] rounded-sm" />
        <div>
          <div className="skeleton h-6 w-28 rounded-full" />
          <div className="skeleton mt-4 h-12 w-4/5 rounded-sm" />
          <div className="skeleton mt-5 h-8 w-36 rounded-sm" />
          <div className="mt-6 space-y-2.5">
            <div className="skeleton h-4 rounded-sm" />
            <div className="skeleton h-4 w-11/12 rounded-sm" />
            <div className="skeleton h-4 w-2/3 rounded-sm" />
          </div>
          <div className="skeleton mt-8 h-40 rounded-sm" />
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <div className="skeleton h-14 rounded-sm" />
            <div className="skeleton h-14 rounded-sm" />
          </div>
        </div>
      </div>
    </div>
  );
}
