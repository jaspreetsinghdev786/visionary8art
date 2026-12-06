/** Remounts on every navigation, so each storefront page plays the short enter animation. */
export default function StoreTemplate({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
