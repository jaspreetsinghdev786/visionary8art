"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { Minus, Plus } from "lucide-react";
import { addToCartAction, buyNowAction } from "@/actions/cart";
import { Button } from "@/components/ui/button";
import { CustomizationFields } from "@/components/store/customization-fields";
import { basePrice, depositFor, priceCustomization, type PricingField, type Selection } from "@/lib/pricing";
import { cn, formatMoney } from "@/lib/utils";

export type FormProduct = {
  id: string;
  price: number | null;
  salePrice: number | null;
  preorderEnabled: boolean;
  preorderPrice: number | null;
  preorderDepositType: string;
  preorderDepositValue: number | null;
  giftWrapAvailable: boolean;
};

export type FormVariant = { id: string; name: string; priceDelta: number; available: boolean };

type Props = {
  product: FormProduct;
  variants: FormVariant[];
  fields: PricingField[];
  currency: string;
  locale: string;
  giftWrapPrice: number | null;
  /** Units that can still be bought (stock or pre-order slots). Null = no limit. */
  maxQuantity: number | null;
  expected: string | null;
};

export function ProductForm({ product, variants, fields, currency, locale, giftWrapPrice, maxQuantity, expected }: Props) {
  const router = useRouter();
  const idPrefix = useId();
  const form = useRef<HTMLFormElement>(null);
  const [variantId, setVariantId] = useState<string | null>(variants.find((variant) => variant.available)?.id ?? null);
  const [selections, setSelections] = useState<Record<string, Selection>>({});
  const [quantity, setQuantity] = useState(1);
  const [giftWrap, setGiftWrap] = useState(false);
  const [giftMessage, setGiftMessage] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  // False in the server-rendered page, true once the script runs. Until then the buttons cannot work, so they say so.
  const ready = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  const variant = variants.find((candidate) => candidate.id === variantId) ?? null;
  const isPreorder = product.preorderEnabled;
  const limit = Math.min(20, maxQuantity ?? 20);
  const soldOut = limit <= 0 || (variants.length > 0 && !variants.some((candidate) => candidate.available));

  // Live preview only. The server recomputes every figure when the item is added.
  const totals = useMemo(() => {
    const base = basePrice(product, variant?.priceDelta ?? 0, isPreorder) ?? 0;
    const priced = priceCustomization(fields, Object.values(selections));
    const line = (base + priced.total) * quantity;
    const wrap = giftWrap && giftWrapPrice ? giftWrapPrice : 0;
    return { unit: base + priced.total, extras: priced.total, lines: priced.lines, line, wrap, deposit: isPreorder ? depositFor(product, line, quantity) : line };
  }, [product, variant, fields, selections, quantity, giftWrap, giftWrapPrice, isPreorder]);

  const money = (amount: number) => formatMoney(amount, currency, locale);

  function submit(mode: "cart" | "buy") {
    const priced = priceCustomization(fields, Object.values(selections));
    setErrors(priced.errors);
    setMessage(null);
    const firstInvalid = Object.keys(priced.errors)[0];
    if (firstInvalid) {
      // Take the visitor to the first problem instead of leaving them to hunt for it.
      const target = form.current?.querySelector<HTMLElement>(`[data-field="${firstInvalid}"] :is(input, select, textarea)`);
      target?.focus();
      setMessage({ ok: false, text: "Please complete the highlighted details." });
      return;
    }
    const payload = {
      productId: product.id,
      variantId,
      quantity,
      selections: Object.values(selections),
      giftWrap,
      giftMessage: giftWrap ? giftMessage : null,
    };
    startTransition(async () => {
      const result = mode === "buy" ? await buyNowAction(payload) : await addToCartAction(payload);
      if (!result) return;
      if (!result.ok) {
        if ("fieldErrors" in result && result.fieldErrors) setErrors(result.fieldErrors as Record<string, string>);
        setMessage({ ok: false, text: result.message ?? "Could not add this item." });
        return;
      }
      setMessage({ ok: true, text: isPreorder ? "Pre-order added to your cart." : "Added to your cart." });
      router.refresh();
    });
  }

  return (
    <form
      ref={form}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit("cart");
      }}
      className="space-y-6"
    >
      {variants.length ? (
        <fieldset>
          <legend className="label">Option{variant ? <span className="font-normal text-muted">: {variant.name}</span> : null}</legend>
          <div className="flex flex-wrap gap-2">
            {variants.map((option) => (
              <label
                key={option.id}
                className={cn(
                  "inline-flex min-h-11 items-center rounded-sm border px-3.5 text-sm font-medium transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink",
                  option.id === variantId ? "border-ink bg-ink text-paper" : "border-[#8c8171] bg-card",
                  option.available ? "cursor-pointer hover:border-ink" : "cursor-not-allowed opacity-50 line-through",
                )}
              >
                <input
                  type="radio"
                  name={`${idPrefix}-variant`}
                  className="visually-hidden"
                  checked={option.id === variantId}
                  disabled={!option.available}
                  onChange={() => setVariantId(option.id)}
                />
                {option.name}
                {option.priceDelta > 0 ? ` (+${money(option.priceDelta)})` : ""}
                {!option.available ? <span className="visually-hidden"> (sold out)</span> : null}
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}

      {fields.length ? (
        <div className="rounded-sm border border-line bg-card p-5">
          <h2 className="font-sans text-sm font-semibold uppercase tracking-[0.16em] text-brass">Personalise it</h2>
          <div className="mt-4">
            <CustomizationFields fields={fields} value={selections} onChange={setSelections} errors={errors} currency={currency} locale={locale} idPrefix={idPrefix} />
          </div>
          {totals.lines.length ? (
            <div className="mt-5 border-t border-line pt-4" aria-live="polite">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">Your details</p>
              <dl className="mt-2 space-y-1 text-sm">
                {totals.lines.map((line) => (
                  <div key={line.fieldId} className="flex justify-between gap-4">
                    <dt className="text-muted">{line.label}</dt>
                    <dd className="break-words text-right font-medium">
                      {line.type === "FILE" ? (selections[line.fieldId]?.value ?? line.value) : line.value}
                      {line.priceDelta ? <span className="text-muted"> +{money(line.priceDelta)}</span> : null}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : null}
        </div>
      ) : null}

      {product.giftWrapAvailable && giftWrapPrice != null ? (
        <div>
          <label className="flex items-center gap-2.5 text-sm font-medium text-ink-soft">
            <input type="checkbox" checked={giftWrap} onChange={(event) => setGiftWrap(event.target.checked)} />
            Add gift packaging{giftWrapPrice > 0 ? ` (+${money(giftWrapPrice)})` : ""}
          </label>
          {giftWrap ? (
            <div className="mt-3">
              <label htmlFor={`${idPrefix}-gift`} className="label">
                Gift message (optional)
              </label>
              <textarea id={`${idPrefix}-gift`} className="input" rows={2} maxLength={300} value={giftMessage} onChange={(event) => setGiftMessage(event.target.value)} />
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-wrap items-end gap-4">
        <div>
          <span id={`${idPrefix}-qty-label`} className="label">
            Quantity
          </span>
          <div className="flex h-12 items-center rounded-sm border border-[#8c8171] bg-card" role="group" aria-labelledby={`${idPrefix}-qty-label`}>
            <button type="button" className="grid size-12 place-items-center disabled:opacity-40" onClick={() => setQuantity((value) => Math.max(1, value - 1))} disabled={quantity <= 1} aria-label="Decrease quantity">
              <Minus className="size-4" aria-hidden="true" />
            </button>
            <output className="w-8 text-center font-semibold tabular-nums" aria-live="polite">
              {quantity}
            </output>
            <button type="button" className="grid size-12 place-items-center disabled:opacity-40" onClick={() => setQuantity((value) => Math.min(limit, value + 1))} disabled={quantity >= limit} aria-label="Increase quantity">
              <Plus className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <dl className="ml-auto text-right text-sm" aria-live="polite">
          <div>
            <dt className="inline text-muted">Total </dt>
            <dd className="inline text-xl font-semibold tabular-nums">{money(totals.line + totals.wrap)}</dd>
          </div>
          {isPreorder && totals.deposit < totals.line ? (
            <div className="text-muted">
              <dt className="inline">Deposit today </dt>
              <dd className="inline font-semibold text-ink tabular-nums">{money(totals.deposit + totals.wrap)}</dd>
              <span>, balance {money(totals.line - totals.deposit)} before dispatch</span>
            </div>
          ) : null}
        </dl>
      </div>

      {isPreorder ? (
        <p className="rounded-sm border border-brass/35 bg-brass-soft/15 px-4 py-3 text-sm text-walnut">
          <strong>This is a pre-order.</strong> It is not in stock today{expected ? ` and is expected ${expected}` : ""}. Dates can move; we will email you if they do.
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <Button type="submit" size="lg" disabled={!ready || pending || soldOut}>
          {soldOut ? "Sold out" : !ready ? "Loading…" : pending ? "Adding…" : isPreorder ? "Pre-order" : "Add to cart"}
        </Button>
        <Button type="button" size="lg" variant="outline" disabled={!ready || pending || soldOut} onClick={() => submit("buy")}>
          {isPreorder ? "Pre-order now" : "Buy now"}
        </Button>
      </div>

      <p role="status" aria-live="polite" className={cn("min-h-5 text-sm font-medium", message?.ok ? "text-success" : "text-danger")}>
        {message?.text}
        {message?.ok ? (
          <>
            {" "}
            <Link href="/cart" className="underline underline-offset-4">
              View cart
            </Link>
          </>
        ) : null}
      </p>
    </form>
  );
}

/**
 * Price and action bar pinned to the bottom of phone and tablet screens.
 * It steps aside while the purchase area itself is on screen, so it never covers
 * the form's own buttons or error messages.
 */
export function StickyBuyBar({ children }: { children: React.ReactNode }) {
  const [inForm, setInForm] = useState(false);

  useEffect(() => {
    const target = document.getElementById("buy");
    if (!target) return;
    const observer = new IntersectionObserver(([entry]) => setInForm(entry.isIntersecting), { rootMargin: "0px 0px -96px 0px" });
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      inert={inForm}
      className={cn(
        "sticky bottom-0 z-30 mx-[calc(-1*clamp(1.25rem,4vw,3rem))] mt-12 flex items-center justify-between gap-4 border-t border-line bg-paper/95 px-[clamp(1.25rem,4vw,3rem)] py-3 backdrop-blur transition-[opacity,translate] duration-200 lg:hidden",
        inForm && "translate-y-full opacity-0",
      )}
    >
      {children}
    </div>
  );
}
