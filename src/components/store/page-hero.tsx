import Link from "next/link";

type Props = {
  eyebrow?: string;
  title: string;
  intro?: string | null;
  crumbs?: { href?: string; label: string }[];
  children?: React.ReactNode;
};

/** Shared top-of-page block: breadcrumb, eyebrow, title, intro. */
export function PageHero({ eyebrow, title, intro, crumbs, children }: Props) {
  return (
    <header className="border-b border-line bg-bone/50">
      <div className="container-page py-12 lg:py-16">
        {crumbs?.length ? (
          <nav aria-label="Breadcrumb" className="mb-5 text-sm text-muted">
            <Link href="/" className="hover:underline">
              Home
            </Link>
            {crumbs.map((crumb) => (
              <span key={crumb.label}>
                {" / "}
                {crumb.href ? (
                  <Link href={crumb.href} className="hover:underline">
                    {crumb.label}
                  </Link>
                ) : (
                  crumb.label
                )}
              </span>
            ))}
          </nav>
        ) : null}
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <h1 className="mt-3 max-w-3xl text-4xl md:text-6xl">{title}</h1>
        {intro ? <p className="mt-5 max-w-2xl text-lg text-ink-soft">{intro}</p> : null}
        {children ? <div className="mt-8">{children}</div> : null}
      </div>
    </header>
  );
}
