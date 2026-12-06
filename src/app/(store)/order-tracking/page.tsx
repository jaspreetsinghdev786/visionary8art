import type { Metadata } from "next";
import Link from "next/link";
import { TrackOrderForm } from "@/components/store/simple-forms";

export const metadata: Metadata = {
  title: "Track an order",
  description: "Check the status of your Visionary8Art order with your order number and email.",
  alternates: { canonical: "/order-tracking" },
};

export default function OrderTrackingPage() {
  return (
    <div className="container-page max-w-xl py-14 lg:py-20">
      <h1 className="text-4xl md:text-5xl">Track an order</h1>
      <p className="mt-3 text-ink-soft">
        Enter the order number from your confirmation email. If you have an account, your orders are also under{" "}
        <Link href="/account/orders" className="underline decoration-brass underline-offset-4">
          your account
        </Link>
        .
      </p>
      <div className="mt-8">
        <TrackOrderForm />
      </div>
    </div>
  );
}
