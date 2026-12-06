import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ReviewForm } from "@/components/store/account-forms";
import { OrderView } from "@/components/store/order-view";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getOrderForUser } from "@/services/orders";

export const metadata: Metadata = { title: "Order details" };

type Props = { params: Promise<{ id: string }> };

export default async function AccountOrderPage({ params }: Props) {
  const { id } = await params;
  const user = await requireUser(`/account/orders/${id}`);
  // Scoped to the signed-in user: another customer's order id returns "not found".
  const order = await getOrderForUser(id, user.id);
  if (!order) notFound();

  // Reviews open once the order is delivered, one per product.
  const productIds = [...new Set(order.items.map((item) => item.productId).filter((value): value is string => Boolean(value)))];
  const reviewed =
    order.status === "DELIVERED" && productIds.length
      ? new Set((await db.review.findMany({ where: { userId: user.id, productId: { in: productIds } }, select: { productId: true } })).map((review) => review.productId))
      : new Set<string>();
  const toReview =
    order.status === "DELIVERED"
      ? productIds.filter((productId) => !reviewed.has(productId)).map((productId) => ({ productId, name: order.items.find((item) => item.productId === productId)!.productName }))
      : [];

  return (
    <div className="space-y-12">
      <p className="text-sm">
        <Link href="/account/orders" className="underline decoration-brass underline-offset-4">
          All orders
        </Link>
      </p>
      <OrderView order={order} />
      {toReview.length ? (
        <section aria-labelledby="review-title">
          <h2 id="review-title" className="text-2xl">
            Review your order
          </h2>
          <p className="mt-2 text-sm text-muted">Reviews are checked by our team before they appear on the site.</p>
          <ul className="mt-6 space-y-8">
            {toReview.map((item) => (
              <li key={item.productId} className="rounded-sm border border-line bg-card p-6">
                <ReviewForm productId={item.productId} productName={item.name} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
