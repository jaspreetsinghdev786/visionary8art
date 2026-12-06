import { LogoLoader } from "@/components/store/nav-loader";

/**
 * Shown while a storefront page is still loading. It stays invisible for the first
 * moment (see .page-loader), so fast connections never see it and slow ones get the
 * logo being "written" instead of a frozen page.
 */
export default function StoreLoading() {
  return (
    <div role="status" className="page-loader grid min-h-[70vh] place-items-center px-6">
      <LogoLoader />
    </div>
  );
}
