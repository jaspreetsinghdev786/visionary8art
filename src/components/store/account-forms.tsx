"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Heart } from "lucide-react";
import { saveAddressAction, submitReviewAction, toggleWishlistAction } from "@/actions/account";
import { useFormAction } from "@/components/ui/use-form-action";
import { Button } from "@/components/ui/button";
import { CheckboxField, FormMessage, TextAreaField, TextField } from "@/components/ui/field";
import { AddressFields, type AddressValues } from "@/components/store/address-fields";
import { cn } from "@/lib/utils";

export function AddressForm({ addressId, defaults, label, isDefault }: { addressId: string | null; defaults?: AddressValues; label?: string | null; isDefault?: boolean }) {
  const { state, action, pending, onSubmit } = useFormAction(saveAddressAction.bind(null, addressId));
  return (
    <form action={action} onSubmit={onSubmit} className="space-y-4">
      <TextField label="Label (optional)" name="label" defaultValue={label ?? ""} maxLength={40} hint="For example Home or Work." />
      <AddressFields prefix="address" section="shipping" defaults={defaults} errors={state.errors} />
      <CheckboxField label="Use as my default address" name="isDefault" defaultChecked={isDefault} />
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save address"}
      </Button>
      <FormMessage state={state} />
    </form>
  );
}

export function WishlistButton({ productId, saved, className }: { productId: string; saved: boolean; className?: string }) {
  const router = useRouter();
  const [isSaved, setSaved] = useState(saved);
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      aria-pressed={isSaved}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await toggleWishlistAction(productId);
          if (!result.ok) {
            if (result.signIn) router.push(`/login?next=${encodeURIComponent(`/account/wishlist?add=${productId}`)}`);
            return;
          }
          setSaved(result.saved);
        })
      }
      className={cn("inline-flex min-h-11 items-center gap-2 text-sm font-medium underline-offset-4 hover:underline disabled:opacity-60", className)}
    >
      <Heart className="size-4.5" fill={isSaved ? "currentColor" : "none"} aria-hidden="true" />
      {isSaved ? "Saved to wishlist" : "Add to wishlist"}
    </button>
  );
}

export function ReviewForm({ productId, productName }: { productId: string; productName: string }) {
  const { state, action, pending, onSubmit } = useFormAction(submitReviewAction.bind(null, productId));
  if (state.ok) return <FormMessage state={state} />;
  return (
    <form action={action} onSubmit={onSubmit} className="space-y-4">
      <fieldset>
        <legend className="label">Your rating for {productName}</legend>
        <div className="flex flex-wrap gap-2">
          {[5, 4, 3, 2, 1].map((rating) => (
            <label key={rating} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-sm border border-[#8c8171] bg-card px-3 text-sm font-medium has-checked:border-ink has-checked:bg-ink has-checked:text-paper">
              <input type="radio" name="rating" value={rating} className="visually-hidden" required />
              {rating} {rating === 1 ? "star" : "stars"}
            </label>
          ))}
        </div>
        {state.errors?.rating ? <p className="field-error">{state.errors.rating[0]}</p> : null}
      </fieldset>
      <TextField label="Title (optional)" name="title" maxLength={120} errors={state.errors?.title} />
      <TextAreaField label="Your review" name="body" maxLength={2000} errors={state.errors?.body} required />
      <Button type="submit" disabled={pending}>
        {pending ? "Sending…" : "Submit review"}
      </Button>
      <FormMessage state={state} />
    </form>
  );
}
