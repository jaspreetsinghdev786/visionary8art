import Link from "next/link";
import { cn } from "@/lib/utils";

export function PageHeader({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
      <div>
        <h1 className="text-3xl md:text-[2.6rem]">{title}</h1>
        {description ? <p className="mt-2 max-w-2xl text-sm text-muted">{description}</p> : null}
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
    </header>
  );
}

export function Panel({ title, description, children, className, id }: { title?: string; description?: string; children: React.ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={cn("rounded-sm border border-line bg-card p-5 shadow-[0_1px_2px_rgb(23_19_15/0.05)] md:p-6", className)}>
      {title ? <h2 className="font-sans text-lg font-semibold tracking-normal">{title}</h2> : null}
      {description ? <p className="mt-1 text-sm text-muted">{description}</p> : null}
      <div className={title || description ? "mt-4" : undefined}>{children}</div>
    </section>
  );
}

/** Wide tables scroll inside their own box instead of breaking the page on small screens. */
export function Table({ head, children, caption }: { head: string[]; children: React.ReactNode; caption: string }) {
  return (
    <div className="overflow-x-auto rounded-sm border border-line bg-card shadow-[0_1px_2px_rgb(23_19_15/0.05)]">
      <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
        <caption className="visually-hidden">{caption}</caption>
        <thead>
          <tr className="border-b border-line bg-[#f3e6cb]/70">
            {head.map((label) => (
              <th key={label} scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.1em] text-ink-soft">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line [&_td]:px-4 [&_td]:py-3 [&_td]:align-top [&_tr]:transition-colors hover:[&_tr]:bg-paper">{children}</tbody>
      </table>
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-md border border-dashed border-line bg-card p-8 text-center text-sm text-muted">{children}</p>;
}

export function Stat({ label, value, hint, href }: { label: string; value: string | number; hint?: string; href?: string }) {
  const body = (
    <>
      <span className="block text-sm text-muted">{label}</span>
      <span className="mt-1 block font-display text-3xl tabular-nums">{value}</span>
      {hint ? <span className="mt-1 block text-xs text-muted">{hint}</span> : null}
    </>
  );
  const box = "block rounded-sm border border-line border-l-[3px] border-l-leaf bg-card p-5 shadow-[0_1px_2px_rgb(23_19_15/0.05)]";
  return href ? (
    <Link href={href} className={cn(box, "transition-colors hover:bg-paper")}>
      {body}
    </Link>
  ) : (
    <div className={box}>{body}</div>
  );
}

export function Pager({ page, pages, href }: { page: number; pages: number; href: (page: number) => string }) {
  if (pages <= 1) return null;
  const link = "rounded-sm border border-line px-3 py-1.5 text-sm font-medium hover:border-leaf hover:text-leaf";
  return (
    <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-3 text-sm">
      {page > 1 ? (
        <Link href={href(page - 1)} className={link}>
          Previous
        </Link>
      ) : (
        <span />
      )}
      <span className="text-muted">
        Page {page} of {pages}
      </span>
      {page < pages ? (
        <Link href={href(page + 1)} className={link}>
          Next
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}

/** A required tick box in front of an action that cannot be undone. */
export function ConfirmCheck({ label = "I understand this cannot be undone." }: { label?: string }) {
  return (
    <label className="flex items-start gap-2 text-sm text-ink-soft">
      <input type="checkbox" name="confirm" required className="mt-1 shrink-0" />
      {label}
    </label>
  );
}

/** Compact search/filter bar that submits as a plain GET form, so results are linkable. */
export function FilterBar({ children }: { children: React.ReactNode }) {
  return (
    <search>
      <form method="get" className="mb-4 flex flex-wrap items-end gap-3">
        {children}
        <button type="submit" className="min-h-12 rounded-sm border border-leaf px-5 text-sm font-semibold text-leaf transition-colors hover:bg-leaf hover:text-paper">
          Apply
        </button>
      </form>
    </search>
  );
}
