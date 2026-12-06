import { csvResponse } from "@/lib/admin";
import { audit } from "@/lib/audit";
import { can, getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { orderWhere } from "@/lib/order-filters";

const MAX_ROWS = 5000;

const amount = (minor: number) => (minor / 100).toFixed(2);

export async function GET(request: Request) {
  const user = await getUser();
  // Same answer for signed-out visitors and for staff without the permission.
  if (!user || !can(user.role, "orders")) return new Response("Not found", { status: 404 });

  const params = Object.fromEntries(new URL(request.url).searchParams);
  const orders = await db.order.findMany({
    where: orderWhere(params),
    orderBy: { placedAt: "desc" },
    take: MAX_ROWS,
    include: { items: { select: { productName: true, variantName: true, sku: true, quantity: true } }, shipments: { select: { carrier: true, trackingNumber: true }, take: 1 } },
  });

  const head = ["Order", "Placed (UTC)", "Status", "Payment", "Customer", "Email", "Phone", "Items", "Currency", "Subtotal", "Discount", "Shipping", "Gift packaging", "Total", "Paid", "Refunded", "Coupon", "Delivery method", "Payment method", "Ship to", "Carrier", "Tracking"];
  const rows = orders.map((order) => {
    const address = order.shippingAddress as Record<string, string | null>;
    return [
      order.number,
      order.placedAt.toISOString().replace("T", " ").slice(0, 16),
      order.status,
      order.paymentStatus,
      order.customerName,
      order.email,
      order.phone,
      order.items.map((item) => `${item.quantity} x ${item.productName}${item.variantName ? ` (${item.variantName})` : ""} [${item.sku}]`).join("; "),
      order.currency,
      amount(order.subtotal),
      amount(order.discountTotal),
      amount(order.shippingTotal),
      amount(order.giftWrapTotal),
      amount(order.total),
      amount(order.amountPaid),
      amount(order.amountRefunded),
      order.couponCode,
      order.shippingMethod,
      order.paymentProvider,
      [address.line1, address.line2, address.city, address.region, address.postalCode, address.country].filter(Boolean).join(", "),
      order.shipments[0]?.carrier,
      order.shipments[0]?.trackingNumber,
    ];
  });

  await audit({ userId: user.id, action: "order.export", entity: "Order", summary: `${orders.length} orders exported` });
  return csvResponse("orders", [head, ...rows]);
}
