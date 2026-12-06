import type { Metadata } from "next";
import Link from "next/link";
import { adjustInventoryAction } from "@/actions/admin/store";
import { AdminForm } from "@/components/admin/admin-form";
import { Empty, FilterBar, PageHeader } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Inventory" };

const small = "input !min-h-10 !py-1.5 text-sm mt-1 font-normal text-ink";

type Props = { searchParams: Promise<{ q?: string; low?: string }> };

export default async function AdminInventoryPage({ searchParams }: Props) {
  await requireAdmin("inventory");
  const params = await searchParams;
  const q = params.q?.trim().slice(0, 80);
  const low = params.low === "1";

  const rows = await db.inventory.findMany({
    where: {
      ...(low ? { isTracked: true, quantity: { lte: db.inventory.fields.lowStockThreshold } } : {}),
      ...(q
        ? {
            OR: [
              { product: { name: { contains: q, mode: "insensitive" } } },
              { product: { sku: { contains: q, mode: "insensitive" } } },
              { variant: { sku: { contains: q, mode: "insensitive" } } },
            ],
          }
        : {}),
    },
    orderBy: [{ product: { name: "asc" } }, { createdAt: "asc" }],
    take: 200,
    include: { product: { select: { id: true, name: true, sku: true } }, variant: { select: { name: true, sku: true } } },
  });

  return (
    <>
      <PageHeader title="Inventory" description="Stock is reserved when an order is placed and returned when it is cancelled. Every change here is logged with your name." />
      <FilterBar>
        <div>
          <label htmlFor="q" className="label">
            Search
          </label>
          <input id="q" name="q" type="search" defaultValue={q} placeholder="Product name or SKU" className="input w-64" />
        </div>
        <label className="flex min-h-12 items-center gap-2 text-sm">
          <input type="checkbox" name="low" value="1" defaultChecked={low} />
          Low or out of stock only
        </label>
      </FilterBar>

      {rows.length ? (
        <ul className="space-y-3">
          {rows.map((row) => {
            const out = row.isTracked && row.quantity <= 0;
            const isLow = row.isTracked && !out && row.quantity <= row.lowStockThreshold;
            return (
              <li key={row.id} className="rounded-md border border-line bg-card p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <p>
                    <Link href={`/admin/products/${row.product.id}`} className="font-semibold underline underline-offset-4">
                      {row.product.name}
                    </Link>
                    {row.variant ? ` · ${row.variant.name}` : ""}
                    <span className="ml-2 text-xs text-muted">SKU {row.variant?.sku ?? row.product.sku}</span>
                  </p>
                  {!row.isTracked ? <Badge tone="outline">Made to order</Badge> : out ? <Badge tone="danger">Out of stock</Badge> : isLow ? <Badge tone="warn">Low stock</Badge> : <Badge tone="success">In stock</Badge>}
                </div>
                <AdminForm action={adjustInventoryAction.bind(null, row.id)} submitLabel="Save stock" size="sm" variant="outline" className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-[7rem_7rem_11rem_1fr]">
                    <label className="block text-xs font-semibold text-muted">
                      In stock
                      <input name="quantity" type="number" min={0} defaultValue={row.quantity} required className={small} />
                    </label>
                    <label className="block text-xs font-semibold text-muted">
                      Low at
                      <input name="lowStockThreshold" type="number" min={0} defaultValue={row.lowStockThreshold} className={small} />
                    </label>
                    <label className="block text-xs font-semibold text-muted">
                      Reason
                      <select name="reason" defaultValue="ADJUSTMENT" className={small}>
                        <option value="ADJUSTMENT">Correction</option>
                        <option value="RESTOCK">Restock</option>
                        <option value="INITIAL">Opening count</option>
                      </select>
                    </label>
                    <label className="block text-xs font-semibold text-muted">
                      Note (optional)
                      <input name="note" maxLength={300} className={small} />
                    </label>
                  </div>
                  <label className="flex items-center gap-2 text-sm text-ink-soft">
                    <input type="checkbox" name="isTracked" defaultChecked={row.isTracked} />
                    Track stock (untick for made-to-order pieces that never run out)
                  </label>
                </AdminForm>
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty>No stock records match.</Empty>
      )}
    </>
  );
}
