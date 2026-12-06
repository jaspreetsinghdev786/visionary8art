import { formatMoney, cn } from "@/lib/utils";

type Props = {
  price: number | null;
  salePrice: number | null;
  preorderPrice?: number | null;
  isPreorder?: boolean;
  currency: string;
  locale: string;
  className?: string;
  size?: "sm" | "lg";
};

/** Shows the price a visitor would pay. With no price set, says so instead of inventing one. */
export function Price({ price, salePrice, preorderPrice, isPreorder, currency, locale, className, size = "sm" }: Props) {
  const current = isPreorder && preorderPrice != null ? preorderPrice : (salePrice ?? price);
  const text = size === "lg" ? "text-2xl" : "text-[0.95rem]";

  if (current == null) {
    return <span className={cn("font-medium text-muted", size === "lg" ? "text-lg" : "text-sm", className)}>Price on request</span>;
  }

  const was = price != null && current < price ? price : null;
  return (
    <span className={cn("inline-flex items-baseline gap-2", className)}>
      <span className={cn("font-semibold tabular-nums", text)}>{formatMoney(current, currency, locale)}</span>
      {was != null ? (
        <>
          <span className="visually-hidden">Was</span>
          <s className="text-sm text-muted tabular-nums">{formatMoney(was, currency, locale)}</s>
        </>
      ) : null}
    </span>
  );
}
