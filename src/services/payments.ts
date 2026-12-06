import "server-only";
import Stripe from "stripe";
import { siteUrl } from "@/lib/utils";
import type { Settings } from "@/services/settings";

export type PaymentProvider = "stripe" | "bank_transfer";

let client: Stripe | null = null;

/** Server-only Stripe client. The secret key never reaches the browser. */
export function stripe() {
  if (!process.env.STRIPE_SECRET_KEY) throw new Error("STRIPE_SECRET_KEY is not set.");
  return (client ??= new Stripe(process.env.STRIPE_SECRET_KEY));
}

/** Card payments need both the admin switch and real keys, including the webhook secret that confirms them. */
export function stripeReady(settings: Settings) {
  return settings.stripeEnabled && Boolean(process.env.STRIPE_SECRET_KEY) && Boolean(process.env.STRIPE_WEBHOOK_SECRET);
}

export function paymentMethods(settings: Settings) {
  const methods: { id: PaymentProvider; label: string; description: string }[] = [];
  if (stripeReady(settings)) {
    methods.push({ id: "stripe", label: "Card", description: "Pay securely by card. You will be taken to Stripe to complete payment." });
  }
  if (settings.bankTransferEnabled && settings.bankTransferInstructions) {
    methods.push({ id: "bank_transfer", label: "Bank transfer", description: "We email you the transfer details. Your order is confirmed once we receive the funds." });
  }
  return methods;
}

export const providerLabel: Record<string, string> = { stripe: "Card (Stripe)", bank_transfer: "Bank transfer", none: "No payment needed" };

type CheckoutInput = {
  orderId: string;
  orderNumber: string;
  accessToken: string;
  email: string;
  currency: string;
  amount: number;
  kind: "FULL" | "DEPOSIT" | "BALANCE";
};

/**
 * Creates a hosted Stripe Checkout session. The browser is only redirected to it:
 * the order is marked paid by the signed webhook, never by the return URL.
 */
export async function createStripeCheckout(input: CheckoutInput) {
  const label = input.kind === "DEPOSIT" ? "Pre-order deposit" : input.kind === "BALANCE" ? "Balance payment" : "Payment";
  const session = await stripe().checkout.sessions.create({
    mode: "payment",
    customer_email: input.email,
    client_reference_id: input.orderId,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: input.currency.toLowerCase(),
          unit_amount: input.amount,
          product_data: { name: `${label} for order ${input.orderNumber}` },
        },
      },
    ],
    metadata: { orderId: input.orderId, kind: input.kind },
    payment_intent_data: { metadata: { orderId: input.orderId, kind: input.kind } },
    success_url: siteUrl(`/orders/${input.accessToken}?payment=success`),
    cancel_url: siteUrl(`/orders/${input.accessToken}?payment=cancelled`),
  });
  if (!session.url) throw new Error("Stripe did not return a checkout URL.");
  return { id: session.id, url: session.url };
}

/** Refunds part or all of a settled Checkout session through the Stripe API. */
export async function refundStripeSession(sessionId: string, amount: number) {
  const session = await stripe().checkout.sessions.retrieve(sessionId);
  const intent = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;
  if (!intent) throw new Error("That payment has no Stripe payment intent to refund.");
  const refund = await stripe().refunds.create({ payment_intent: intent, amount });
  if (refund.status === "failed" || refund.status === "canceled") throw new Error(`Stripe refund ${refund.status}.`);
  return refund.id;
}
