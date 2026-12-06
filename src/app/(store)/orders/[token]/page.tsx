import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OrderView } from "@/components/store/order-view";
import { getOrderByToken } from "@/services/orders";

// The URL holds the order's access token: keep it out of search engines and out of Referer headers.
export const metadata: Metadata = { title: "Your order", robots: { index: false, follow: false }, referrer: "no-referrer" };

type Props = { params: Promise<{ token: string }>; searchParams: Promise<{ payment?: string }> };

export default async function OrderPage({ params, searchParams }: Props) {
  const [{ token }, { payment }] = await Promise.all([params, searchParams]);
  const order = await getOrderByToken(token);
  if (!order) notFound();

  return (
    <div className="container-page max-w-4xl py-10 lg:py-14">
      <OrderView order={order} notice={payment === "success" || payment === "cancelled" ? payment : undefined} />
    </div>
  );
}
