import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { CouponForm, EditCustomization, QuantityControl } from "@/components/store/cart-controls";
import { getCart } from "@/services/cart";
import { formatDate, formatMoney } from "@/lib/utils";

export const metadata: Metadata = { title: "Cart", robots: { index: false } };

export default async function CartPage() {
  const cart = await getCart();
  const money = (amount: number) => formatMoney(amount, cart.currency, cart.locale);

  if (!cart.lines.length) {
    return (
      <div className="container-page py-24 text-center">
        <h1 className="text-4xl md:text-5xl">Your cart is empty</h1>
        <p className="mt-3 text-ink-soft">Find a piece you like, or tell us what you would like made.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <ButtonLink href="/shop" size="lg">
            Shop all
          </ButtonLink>
          <ButtonLink href="/custom-order" size="lg" variant="outline">
            Request a custom order
          </ButtonLink>
        </div>
      </div>
    );
  }

  return (
    <div className="container-page py-10 lg:py-14">
      <h1 className="text-4xl md:text-5xl">Cart</h1>

      <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_24rem]">
        <ul className="divide-y divide-line border-y border-line">
          {cart.lines.map((line) => (
            <li key={line.id} className="grid grid-cols-[5.5rem_1fr] gap-4 py-6 sm:grid-cols-[7.5rem_1fr] sm:gap-6">
              <Link href={`/products/${line.slug}`} className="relative block aspect-[4/5] overflow-hidden rounded-sm bg-bone">
                {line.imageUrl ? <Image src={line.imageUrl} alt={line.imageAlt} fill sizes="120px" className="object-cover" /> : null}
              </Link>

              <div className="min-w-0">
                <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1">
                  <div className="min-w-0">
                    <h2 className="font-sans text-lg font-semibold leading-snug tracking-normal">
                      <Link href={`/products/${line.slug}`} className="hover:underline">
                        {line.name}
                      </Link>
                    </h2>
                    <p className="text-sm text-muted">
                      {line.variantName ? `${line.variantName} · ` : ""}SKU {line.sku}
                    </p>
                  </div>
                  <p className="text-right">
                    <span className="block font-semibold tabular-nums">{money(line.lineTotal)}</span>
                    {line.quantity > 1 ? <span className="block text-sm text-muted tabular-nums">{money(line.unitPrice)} each</span> : null}
                  </p>
                </div>

                {line.isPreorder ? (
                  <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-walnut">
                    <Badge tone="ink">Pre-order</Badge>
                    Not in stock yet{line.expectedAt ? `, expected ${formatDate(line.expectedAt, cart.locale)}` : ""}.
                    {line.deposit < line.lineTotal ? ` Deposit today ${money(line.deposit)}.` : ""}
                  </p>
                ) : null}

                {line.customization.length ? (
                  <dl className="mt-3 space-y-0.5 text-sm">
                    {line.customization.map((entry) => (
                      <div key={entry.fieldId} className="flex gap-2">
                        <dt className="shrink-0 text-muted">{entry.label}:</dt>
                        <dd className="min-w-0 break-words">
                          {entry.fileUrl ? (
                            <a href={entry.fileUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
                              View file
                            </a>
                          ) : (
                            entry.value
                          )}
                          {entry.priceDelta ? <span className="text-muted"> (+{money(entry.priceDelta)})</span> : null}
                        </dd>
                      </div>
                    ))}
                  </dl>
                ) : null}

                {line.giftWrap ? (
                  <p className="mt-2 text-sm">
                    <span className="text-muted">Gift packaging:</span> {line.giftWrapPrice ? `+${money(line.giftWrapPrice)}` : "included"}
                    {line.giftMessage ? <span className="block text-muted">“{line.giftMessage}”</span> : null}
                  </p>
                ) : null}

                {line.issue ? (
                  <p className="mt-3 rounded-sm border border-danger/30 bg-danger/8 px-3 py-2 text-sm font-medium text-danger" role="alert">
                    {line.issue}
                  </p>
                ) : null}

                <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
                  <QuantityControl itemId={line.id} quantity={line.quantity} name={line.name} />
                  {line.fields.length ? (
                    <EditCustomization itemId={line.id} name={line.name} fields={line.fields} selections={line.selections} currency={cart.currency} locale={cart.locale} />
                  ) : null}
                </div>
              </div>
            </li>
          ))}
        </ul>

        <aside className="h-fit rounded-sm border border-line bg-card p-6 lg:sticky lg:top-28" aria-labelledby="summary-title">
          <h2 id="summary-title" className="text-2xl">
            Summary
          </h2>

          <div className="mt-5">
            <CouponForm applied={cart.coupon?.code ?? null} />
            {cart.couponError ? <p className="text-sm font-medium text-danger">{cart.couponError}</p> : null}
          </div>

          <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
            <div className="flex justify-between">
              <dt>Subtotal</dt>
              <dd className="tabular-nums">{money(cart.subtotal)}</dd>
            </div>
            {cart.discount ? (
              <div className="flex justify-between text-success">
                <dt>Discount ({cart.coupon?.code})</dt>
                <dd className="tabular-nums">−{money(cart.discount)}</dd>
              </div>
            ) : null}
            {cart.giftWrapTotal ? (
              <div className="flex justify-between">
                <dt>Gift packaging</dt>
                <dd className="tabular-nums">{money(cart.giftWrapTotal)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between text-muted">
              <dt>Shipping</dt>
              <dd>{cart.coupon?.freeShipping ? "Free with code" : "Calculated at checkout"}</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-3 text-base font-semibold">
              <dt>Total before shipping</dt>
              <dd className="tabular-nums">{money(cart.total)}</dd>
            </div>
            {cart.balanceLater > 0 ? (
              <>
                <div className="flex justify-between">
                  <dt>Due today</dt>
                  <dd className="font-semibold tabular-nums">{money(cart.dueNow)}</dd>
                </div>
                <div className="flex justify-between text-muted">
                  <dt>Pre-order balance, due later</dt>
                  <dd className="tabular-nums">{money(cart.balanceLater)}</dd>
                </div>
              </>
            ) : null}
          </dl>

          {cart.hasIssues ? (
            <p className="mt-5 text-sm font-medium text-danger">Resolve the highlighted items to continue.</p>
          ) : (
            <ButtonLink href="/checkout" size="lg" className="mt-6 w-full">
              Checkout
            </ButtonLink>
          )}
          <ButtonLink href="/shop" variant="link" className="mt-4 w-full text-sm">
            Continue shopping
          </ButtonLink>
        </aside>
      </div>
    </div>
  );
}
