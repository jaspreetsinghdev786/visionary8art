"use client";

import Image from "next/image";
import Link from "next/link";
import { useId, useRef, useState, useTransition } from "react";
import { X } from "lucide-react";
import { addToCartAction } from "@/actions/cart";
import { Button, buttonStyles } from "@/components/ui/button";
import { Price } from "@/components/store/price";

export type QuickViewProduct = {
  id: string;
  slug: string;
  name: string;
  shortDescription: string | null;
  price: number | null;
  salePrice: number | null;
  preorderPrice: number | null;
  isPreorder: boolean;
  expected: string | null;
  image: { url: string; alt: string; width: number; height: number } | null;
  availability: string;
  canAdd: boolean;
  needsChoices: boolean;
};

export function QuickView({ product, currency, locale }: { product: QuickViewProduct; currency: string; locale: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  // The dialog body mounts on first open, so closed cards add no images to the page.
  const [opened, setOpened] = useState(false);

  function add() {
    startTransition(async () => {
      const result = await addToCartAction({ productId: product.id, quantity: 1, selections: [] });
      setMessage(result.ok ? "Added to your cart." : (result.message ?? "Could not add this item."));
    });
  }

  return (
    <>
      <Button
        variant="light"
        size="sm"
        className="relative z-10 w-full shadow-sm"
        onClick={() => {
          setOpened(true);
          setMessage(null);
          dialog.current?.showModal();
        }}
      >
        Quick view
      </Button>

      {/* closedby="any": click outside to close where supported; Esc and the back gesture work everywhere. */}
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        {...({ closedby: "any" } as object)}
        className="sheet m-auto w-[min(56rem,calc(100vw-2rem))] max-w-none rounded-md bg-paper p-0 text-ink shadow-2xl"
      >
        {opened ? (
          <div className="grid max-h-[85dvh] overflow-y-auto md:grid-cols-2">
            <div className="relative aspect-square bg-bone md:aspect-auto md:min-h-[28rem]">
              {product.image ? <Image src={product.image.url} alt={product.image.alt} fill sizes="(min-width: 768px) 28rem, 100vw" className="object-cover" /> : null}
            </div>
            <div className="flex flex-col gap-4 p-6 md:p-8">
              <div className="flex items-start justify-between gap-4">
                <h1 id={titleId} className="text-3xl">
                  {product.name}
                </h1>
                <form method="dialog">
                  <button className={buttonStyles({ variant: "ghost", size: "icon" })} aria-label="Close quick view">
                    <X className="size-5" aria-hidden="true" />
                  </button>
                </form>
              </div>
              <Price
                price={product.price}
                salePrice={product.salePrice}
                preorderPrice={product.preorderPrice}
                isPreorder={product.isPreorder}
                currency={currency}
                locale={locale}
                size="lg"
              />
              <p className="text-sm font-medium text-ink-soft">
                {product.availability}
                {product.isPreorder && product.expected ? `, expected ${product.expected}` : ""}
              </p>
              {product.shortDescription ? <p className="text-ink-soft">{product.shortDescription}</p> : null}

              <div className="mt-auto flex flex-col gap-3 pt-4">
                {product.canAdd ? (
                  <Button onClick={add} disabled={pending} autoFocus>
                    {pending ? "Adding…" : product.isPreorder ? "Pre-order" : "Add to cart"}
                  </Button>
                ) : null}
                <Link href={`/products/${product.slug}`} className={buttonStyles({ variant: product.canAdd ? "outline" : "primary" })}>
                  {product.needsChoices ? "Personalise this piece" : "View full details"}
                </Link>
                <p role="status" aria-live="polite" className="min-h-5 text-sm font-medium text-success">
                  {message}
                </p>
              </div>
            </div>
          </div>
        ) : null}
      </dialog>
    </>
  );
}
