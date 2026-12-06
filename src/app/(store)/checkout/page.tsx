import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { checkoutAction } from "@/actions/checkout";
import { ButtonLink } from "@/components/ui/button";
import { CheckoutForm } from "@/components/store/checkout-form";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { getCart } from "@/services/cart";
import { paymentMethods } from "@/services/payments";
import { getSettings } from "@/services/settings";
import { formatMoney } from "@/lib/utils";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function CheckoutPage() {
  const [cart, user, settings, methods] = await Promise.all([
    getCart(),
    getUser(),
    getSettings(),
    db.shippingMethod.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { price: "asc" }] }),
  ]);
  if (!cart.lines.length || cart.hasIssues) redirect("/cart");

  const payments = paymentMethods(settings);
  const address = user ? await db.address.findFirst({ where: { userId: user.id }, orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }] }) : null;
  const money = (amount: number) => formatMoney(amount, cart.currency, cart.locale);

  return (
    <div className="container-page py-10 lg:py-14">
      <h1 className="text-4xl md:text-5xl">Checkout</h1>

      <ul className="mt-8 flex gap-4 overflow-x-auto pb-2" aria-label="Items in this order">
        {cart.lines.map((line) => (
          <li key={line.id} className="flex w-64 shrink-0 gap-3 rounded-sm border border-line bg-card p-3">
            <span className="relative block size-16 shrink-0 overflow-hidden rounded-sm bg-bone">
              {line.imageUrl ? <Image src={line.imageUrl} alt="" fill sizes="64px" className="object-cover" /> : null}
            </span>
            <span className="min-w-0 text-sm">
              <span className="block truncate font-semibold">{line.name}</span>
              <span className="block text-muted">
                Qty {line.quantity} · {money(line.lineTotal)}
              </span>
              {line.isPreorder ? <span className="block font-medium text-walnut">Pre-order</span> : null}
              {line.customization.length ? <span className="block text-muted">Personalised</span> : null}
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-10">
        {!methods.length || !payments.length ? (
          // Honest dead end: the business has to configure delivery and payment before orders can be taken.
          <div className="rounded-sm border border-line bg-card p-8">
            <h2 className="text-2xl">Online checkout is not open yet</h2>
            <p className="mt-2 max-w-xl text-ink-soft">
              {!payments.length ? "No payment method has been set up for this store. " : ""}
              {!methods.length ? "No delivery method has been set up for this store. " : ""}
              Your cart is saved. In the meantime you can send us your order as a request and we will reply with the details.
            </p>
            <ButtonLink href="/custom-order" className="mt-5">
              Send a request instead
            </ButtonLink>
          </div>
        ) : (
          <CheckoutForm
            action={checkoutAction}
            email={user?.email ?? ""}
            address={address ?? { fullName: user?.name, phone: user?.phone }}
            signedIn={Boolean(user)}
            shippingMethods={methods.map((method) => ({
              id: method.id,
              name: method.name,
              description: method.description,
              price: method.price,
              freeOver: method.freeOver,
              eta: method.minDays || method.maxDays ? `${[method.minDays, method.maxDays].filter(Boolean).join(" to ")} days` : null,
            }))}
            paymentMethods={payments}
            totals={{ subtotal: cart.subtotal, discount: cart.discount, giftWrap: cart.giftWrapTotal, balanceLater: cart.balanceLater, freeShipping: cart.coupon?.freeShipping ?? false }}
            currency={cart.currency}
            locale={cart.locale}
            submitLabel={cart.hasPreorder ? "Place pre-order" : "Place order"}
          />
        )}
      </div>
    </div>
  );
}
