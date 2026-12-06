"use client";

import { useActionState, useId, useRef, useState, useTransition } from "react";
import { Minus, Plus, X } from "lucide-react";
import { applyCouponAction, removeItemAction, setQuantityAction, updateCustomizationAction } from "@/actions/cart";
import { Button, buttonStyles } from "@/components/ui/button";
import { CustomizationFields } from "@/components/store/customization-fields";
import { idle } from "@/lib/action";
import { priceCustomization, type PricingField, type Selection } from "@/lib/pricing";

export function QuantityControl({ itemId, quantity, name }: { itemId: string; quantity: number; name: string }) {
  const [pending, startTransition] = useTransition();
  const change = (next: number) => startTransition(() => setQuantityAction(itemId, next));

  return (
    <div className="flex items-center gap-3">
      <div className="flex h-11 items-center rounded-sm border border-[#8c8171] bg-card" role="group" aria-label={`Quantity of ${name}`}>
        <button type="button" className="grid size-11 place-items-center disabled:opacity-40" disabled={pending || quantity <= 1} onClick={() => change(quantity - 1)} aria-label="Decrease quantity">
          <Minus className="size-4" aria-hidden="true" />
        </button>
        <output className="w-7 text-center font-semibold tabular-nums" aria-live="polite">
          {quantity}
        </output>
        <button type="button" className="grid size-11 place-items-center disabled:opacity-40" disabled={pending || quantity >= 20} onClick={() => change(quantity + 1)} aria-label="Increase quantity">
          <Plus className="size-4" aria-hidden="true" />
        </button>
      </div>
      <button
        type="button"
        className="text-sm font-medium text-muted underline underline-offset-4 hover:text-danger disabled:opacity-50"
        disabled={pending}
        onClick={() => startTransition(() => removeItemAction(itemId))}
      >
        Remove<span className="visually-hidden"> {name}</span>
      </button>
    </div>
  );
}

type EditProps = { itemId: string; name: string; fields: PricingField[]; selections: Selection[]; currency: string; locale: string };

export function EditCustomization({ itemId, name, fields, selections, currency, locale }: EditProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const idPrefix = useId();
  const initial = () => Object.fromEntries(selections.map((selection) => [selection.fieldId, selection]));
  const [value, setValue] = useState<Record<string, Selection>>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function save() {
    const priced = priceCustomization(fields, Object.values(value));
    setErrors(priced.errors);
    if (Object.keys(priced.errors).length) return;
    startTransition(async () => {
      const result = await updateCustomizationAction(itemId, Object.values(value));
      if (!result.ok) {
        if ("fieldErrors" in result && result.fieldErrors) setErrors(result.fieldErrors);
        setMessage(result.message ?? "Could not save.");
        return;
      }
      dialog.current?.close();
    });
  }

  return (
    <>
      <button
        type="button"
        className="text-sm font-medium underline decoration-brass underline-offset-4"
        onClick={() => {
          setValue(initial());
          setErrors({});
          setMessage(null);
          dialog.current?.showModal();
        }}
      >
        Edit personalisation<span className="visually-hidden"> for {name}</span>
      </button>

      <dialog
        ref={dialog}
        aria-labelledby={`${idPrefix}-title`}
        {...({ closedby: "any" } as object)}
        className="sheet m-auto w-[min(34rem,calc(100vw-2rem))] max-w-none rounded-md bg-paper p-0 text-ink shadow-2xl"
      >
        <div className="max-h-[85dvh] overflow-y-auto p-6">
          <div className="flex items-start justify-between gap-4">
            <h2 id={`${idPrefix}-title`} className="text-2xl">
              Personalise {name}
            </h2>
            <form method="dialog">
              <button className={buttonStyles({ variant: "ghost", size: "icon" })} aria-label="Close">
                <X className="size-5" aria-hidden="true" />
              </button>
            </form>
          </div>
          <div className="mt-5">
            <CustomizationFields fields={fields} value={value} onChange={setValue} errors={errors} currency={currency} locale={locale} idPrefix={idPrefix} />
          </div>
          <p role="status" aria-live="polite" className="mt-3 min-h-5 text-sm font-medium text-danger">
            {message}
          </p>
          <div className="mt-2 flex justify-end gap-2">
            <Button variant="outline" onClick={() => dialog.current?.close()}>
              Cancel
            </Button>
            <Button onClick={save} disabled={pending}>
              {pending ? "Saving…" : "Save"}
            </Button>
          </div>
        </div>
      </dialog>
    </>
  );
}

export function CouponForm({ applied }: { applied: string | null }) {
  const [state, action, pending] = useActionState(applyCouponAction, idle);

  return (
    <form action={action}>
      <label htmlFor="coupon" className="label">
        Discount code
      </label>
      {applied ? (
        <div className="flex items-center justify-between gap-3 rounded-sm border border-success/30 bg-success/8 px-3 py-2.5 text-sm">
          <span>
            <strong>{applied}</strong> applied
          </span>
          <button name="intent" value="remove" className="font-medium underline underline-offset-4" disabled={pending}>
            Remove
          </button>
        </div>
      ) : (
        <div className="flex gap-2">
          <input id="coupon" name="code" className="input uppercase" autoComplete="off" autoCapitalize="characters" spellCheck={false} aria-describedby="coupon-status" />
          <Button type="submit" variant="outline" disabled={pending}>
            Apply
          </Button>
        </div>
      )}
      <p id="coupon-status" role="status" aria-live="polite" className={`mt-1.5 min-h-5 text-sm font-medium ${state.ok ? "text-success" : "text-danger"}`}>
        {state.message}
      </p>
    </form>
  );
}
