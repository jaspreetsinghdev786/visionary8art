import type { Prisma } from "@/generated/prisma/client";

export type OrderFilters = { q?: string; status?: string; payment?: string; from?: string; to?: string };

const STATUSES = ["PENDING", "CONFIRMED", "PROCESSING", "CUSTOMIZATION_IN_PROGRESS", "READY_TO_SHIP", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"] as const;
const PAYMENTS = ["UNPAID", "PENDING", "PARTIALLY_PAID", "PAID", "FAILED", "CANCELLED", "REFUNDED"] as const;

function day(value: string | undefined, endOfDay = false) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new Date(`${value}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}Z`);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

/** One place turns the admin order filters into a query, so the list and the CSV export always agree. */
export function orderWhere(filters: OrderFilters): Prisma.OrderWhereInput {
  const q = filters.q?.trim().slice(0, 80);
  const status = STATUSES.find((candidate) => candidate === filters.status);
  const payment = PAYMENTS.find((candidate) => candidate === filters.payment);
  const from = day(filters.from);
  const to = day(filters.to, true);

  return {
    ...(q ? { OR: [{ number: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { customerName: { contains: q, mode: "insensitive" } }] } : {}),
    ...(status ? { status } : filters.status === "open" ? { status: { in: ["CONFIRMED", "PROCESSING", "CUSTOMIZATION_IN_PROGRESS", "READY_TO_SHIP"] } } : {}),
    ...(payment ? { paymentStatus: payment } : {}),
    ...(from || to ? { placedAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}),
  };
}
