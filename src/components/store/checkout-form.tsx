"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { ActionState } from "@/lib/action";
import { useFormAction } from "@/components/ui/use-form-action";
import { Button } from "@/components/ui/button";
import { FormMessage, TextAreaField, TextField } from "@/components/ui/field";
import { AddressFields, type AddressValues } from "@/components/store/address-fields";
import { formatMoney } from "@/lib/utils";

type Method = { id: string; name: string; description: string | null; price: number; freeOver: number | null; eta: string | null };
type Pay = { id: string; label: string; description: string };

type Props = {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  email: string;
  address: AddressValues;
  signedIn: boolean;
  /** Empty for quote orders, where delivery is part of the quote. */
  shippingMethods: Method[];
  paymentMethods: Pay[];
  totals: { subtotal: number; discount: number; giftWrap: number; balanceLater: number; freeShipping: boolean };
  currency: string;
  locale: string;
  submitLabel: string;
};

export function CheckoutForm({ action, email, address, signedIn, shippingMethods, paymentMethods, totals, currency, locale, submitLabel }: Props) {
  const { state, action: formAction, pending, onSubmit } = useFormAction(action);
  const [methodId, setMethodId] = useState(shippingMethods[0]?.id ?? "");
  const [billingSame, setBillingSame] = useState(true);
  const form = useRef<HTMLFormElement>(null);
  const money = (amount: number) => formatMoney(amount, currency, locale);

  // After a failed submit, move focus to the first field that needs fixing.
  useEffect(() => {
    if (state.ok || !state.errors) return;
    form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [state]);

  const afterDiscount = totals.subtotal - totals.discount;
  const priceOf = (method: Method) => (totals.freeShipping || (method.freeOver != null && afterDiscount >= method.freeOver) ? 0 : method.price);
  const method = shippingMethods.find((candidate) => candidate.id === methodId);
  const shipping = method ? priceOf(method) : 0;
  const total = afterDiscount + totals.giftWrap + shipping;
  const balanceLater = Math.min(total, totals.balanceLater);

  const legend = "mb-4 font-display text-2xl";

  return (
    <form ref={form} action={formAction} onSubmit={onSubmit} className="grid gap-12 lg:grid-cols-[1fr_24rem]">
      <div className="space-y-10">
        <fieldset>
          <legend className={legend}>Contact</legend>
          <TextField label="Email" name="email" type="email" autoComplete="email" spellCheck={false} defaultValue={email} errors={state.errors?.email} hint="Your order confirmation and updates go here." required />
          {!signedIn ? (
            <p className="hint">
              Have an account?{" "}
              <Link href="/login?next=/checkout" className="underline underline-offset-4">
                Sign in
              </Link>{" "}
              for saved addresses. You can also check out as a guest.
            </p>
          ) : null}
        </fieldset>

        <fieldset>
          <legend className={legend}>Delivery address</legend>
          <AddressFields prefix="shipping" section="shipping" defaults={address} errors={state.errors} />
          {signedIn ? (
            <label className="mt-4 flex items-center gap-2.5 text-sm font-medium text-ink-soft">
              <input type="checkbox" name="saveAddress" />
              Save this address to my account
            </label>
          ) : null}
        </fieldset>

        {shippingMethods.length ? (
          <fieldset aria-describedby={state.errors?.shippingMethodId ? "shipping-error" : undefined}>
            <legend className={legend}>Delivery method</legend>
            <div className="space-y-2">
              {shippingMethods.map((option) => (
                <label key={option.id} className="flex cursor-pointer items-start gap-3 rounded-sm border border-[#8c8171] bg-card p-4 has-checked:border-ink has-checked:ring-1 has-checked:ring-ink">
                  <input type="radio" name="shippingMethodId" value={option.id} checked={methodId === option.id} onChange={() => setMethodId(option.id)} className="mt-0.5" />
                  <span className="flex-1">
                    <span className="block font-semibold">{option.name}</span>
                    {option.description || option.eta ? <span className="block text-sm text-muted">{[option.description, option.eta].filter(Boolean).join(" · ")}</span> : null}
                  </span>
                  <span className="font-semibold tabular-nums">{priceOf(option) === 0 ? "Free" : money(priceOf(option))}</span>
                </label>
              ))}
            </div>
            {state.errors?.shippingMethodId ? (
              <p id="shipping-error" className="field-error" role="alert">
                {state.errors.shippingMethodId[0]}
              </p>
            ) : null}
          </fieldset>
        ) : null}

        <fieldset>
          <legend className={legend}>Billing address</legend>
          <label className="flex items-center gap-2.5 text-sm font-medium text-ink-soft">
            <input type="checkbox" name="billingSame" checked={billingSame} onChange={(event) => setBillingSame(event.target.checked)} />
            Same as delivery address
          </label>
          {!billingSame ? (
            <div className="mt-4">
              <AddressFields prefix="billing" section="billing" errors={state.errors} />
            </div>
          ) : null}
        </fieldset>

        <fieldset aria-describedby={state.errors?.provider ? "provider-error" : undefined}>
          <legend className={legend}>Payment</legend>
          <div className="space-y-2">
            {paymentMethods.map((option, index) => (
              <label key={option.id} className="flex cursor-pointer items-start gap-3 rounded-sm border border-[#8c8171] bg-card p-4 has-checked:border-ink has-checked:ring-1 has-checked:ring-ink">
                <input type="radio" name="provider" value={option.id} defaultChecked={index === 0} className="mt-0.5" />
                <span>
                  <span className="block font-semibold">{option.label}</span>
                  <span className="block text-sm text-muted">{option.description}</span>
                </span>
              </label>
            ))}
          </div>
          {state.errors?.provider ? (
            <p id="provider-error" className="field-error" role="alert">
              {state.errors.provider[0]}
            </p>
          ) : null}
        </fieldset>

        <TextAreaField label="Order note (optional)" name="note" maxLength={1000} errors={state.errors?.note} hint="Anything we should know about this order." />
      </div>

      <aside className="h-fit rounded-sm border border-line bg-card p-6 lg:sticky lg:top-28" aria-labelledby="checkout-summary">
        <h2 id="checkout-summary" className="text-2xl">
          Order total
        </h2>
        <dl className="mt-4 space-y-2 text-sm" aria-live="polite">
          <div className="flex justify-between">
            <dt>Subtotal</dt>
            <dd className="tabular-nums">{money(totals.subtotal)}</dd>
          </div>
          {totals.discount ? (
            <div className="flex justify-between text-success">
              <dt>Discount</dt>
              <dd className="tabular-nums">−{money(totals.discount)}</dd>
            </div>
          ) : null}
          {totals.giftWrap ? (
            <div className="flex justify-between">
              <dt>Gift packaging</dt>
              <dd className="tabular-nums">{money(totals.giftWrap)}</dd>
            </div>
          ) : null}
          {shippingMethods.length ? (
            <div className="flex justify-between">
              <dt>Delivery</dt>
              <dd className="tabular-nums">{shipping === 0 ? "Free" : money(shipping)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between border-t border-line pt-3 text-base font-semibold">
            <dt>Total</dt>
            <dd className="tabular-nums">{money(total)}</dd>
          </div>
          {balanceLater > 0 ? (
            <>
              <div className="flex justify-between">
                <dt>Due today</dt>
                <dd className="font-semibold tabular-nums">{money(total - balanceLater)}</dd>
              </div>
              <div className="flex justify-between text-muted">
                <dt>Pre-order balance, due before dispatch</dt>
                <dd className="tabular-nums">{money(balanceLater)}</dd>
              </div>
            </>
          ) : null}
        </dl>

        <div className="mt-5">
          <div className="flex items-start gap-2.5">
            <input type="checkbox" id="terms" name="terms" className="mt-0.5 shrink-0" aria-invalid={state.errors?.terms ? true : undefined} aria-describedby={state.errors?.terms ? "terms-error" : undefined} required />
            <label htmlFor="terms" className="text-sm text-ink-soft">
              I agree to the{" "}
              <Link href="/terms" target="_blank" className="underline underline-offset-4">
                terms and conditions
              </Link>
              .
            </label>
          </div>
          {state.errors?.terms ? (
            <p id="terms-error" className="field-error" role="alert">
              {state.errors.terms[0]}
            </p>
          ) : null}
        </div>

        <Button type="submit" size="lg" className="mt-5 w-full" disabled={pending}>
          {pending ? "Placing order…" : submitLabel}
        </Button>
        <div className="mt-3">
          <FormMessage state={state} />
        </div>
      </aside>
    </form>
  );
}
