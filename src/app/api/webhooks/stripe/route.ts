import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { db } from "@/lib/db";
import { failPayment, settlePayment } from "@/services/orders";
import { stripe } from "@/services/payments";

/**
 * Stripe webhook: the only place a card payment becomes "paid".
 *
 * The raw body is checked against the Stripe-Signature header with STRIPE_WEBHOOK_SECRET,
 * so a forged request is rejected before anything is read. Each handler is idempotent:
 * Stripe may deliver the same event more than once.
 */
export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = request.headers.get("stripe-signature");
  if (!secret || !process.env.STRIPE_SECRET_KEY) return NextResponse.json({ error: "Stripe is not configured." }, { status: 503 });
  if (!signature) return NextResponse.json({ error: "Missing signature." }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = await stripe().webhooks.constructEventAsync(await request.text(), signature, secret);
  } catch {
    return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        const session = event.data.object;
        // "completed" with payment_status "unpaid" means a delayed method: wait for the async event.
        if (session.payment_status !== "paid") break;
        const payment = await db.payment.findUnique({ where: { provider_providerRef: { provider: "stripe", providerRef: session.id } } });
        if (!payment) {
          console.error(`[stripe] no payment row for session ${session.id}`);
          break;
        }
        if (session.amount_total !== payment.amount || session.currency?.toUpperCase() !== payment.currency.toUpperCase()) {
          console.error(`[stripe] amount mismatch on ${session.id}: got ${session.amount_total} ${session.currency}, expected ${payment.amount} ${payment.currency}`);
          break;
        }
        await settlePayment({ paymentId: payment.id, amount: payment.amount, eventId: event.id });
        break;
      }
      case "checkout.session.async_payment_failed":
      case "checkout.session.expired": {
        const session = event.data.object;
        const payment = await db.payment.findUnique({ where: { provider_providerRef: { provider: "stripe", providerRef: session.id } } });
        if (payment) await failPayment(payment.id, event.type === "checkout.session.expired" ? "CANCELLED" : "FAILED", event.id);
        break;
      }
    }
  } catch (error) {
    // A 500 makes Stripe retry later, which is what we want for a transient failure.
    console.error(`[stripe] handling ${event.type} ${event.id} failed`, error);
    return NextResponse.json({ error: "Handler failed." }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
