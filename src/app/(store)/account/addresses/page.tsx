import type { Metadata } from "next";
import Link from "next/link";
import { deleteAddressAction } from "@/actions/account";
import { ActionButton } from "@/components/ui/action-button";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { AddressForm } from "@/components/store/account-forms";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Addresses" };

type Props = { searchParams: Promise<{ edit?: string; add?: string }> };

export default async function AddressesPage({ searchParams }: Props) {
  const { edit, add } = await searchParams;
  const user = await requireUser("/account/addresses");
  const addresses = await db.address.findMany({ where: { userId: user.id }, orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }] });
  const editing = edit ? addresses.find((address) => address.id === edit) : undefined;

  if (editing || add) {
    return (
      <div className="max-w-xl">
        <p className="text-sm">
          <Link href="/account/addresses" className="underline decoration-brass underline-offset-4">
            All addresses
          </Link>
        </p>
        <h1 className="mt-4 text-4xl md:text-5xl">{editing ? "Edit address" : "Add an address"}</h1>
        <div className="mt-8">
          <AddressForm key={editing?.id ?? "new"} addressId={editing?.id ?? null} defaults={editing ?? { fullName: user.name, phone: user.phone }} label={editing?.label} isDefault={editing?.isDefault ?? addresses.length === 0} />
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-4xl md:text-5xl">Addresses</h1>
        <ButtonLink href="/account/addresses?add=1" variant="outline">
          Add an address
        </ButtonLink>
      </div>
      {addresses.length ? (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {addresses.map((address) => (
            <li key={address.id} className="rounded-sm border border-line bg-card p-5">
              <div className="flex items-center gap-2">
                {address.label ? <span className="font-semibold">{address.label}</span> : null}
                {address.isDefault ? <Badge tone="brass">Default</Badge> : null}
              </div>
              <address className="mt-2 text-sm not-italic text-ink-soft">
                {address.fullName}
                <br />
                {address.line1}
                {address.line2 ? (
                  <>
                    <br />
                    {address.line2}
                  </>
                ) : null}
                <br />
                {[address.city, address.region, address.postalCode].filter(Boolean).join(", ")}
                <br />
                {address.country}
                {address.phone ? (
                  <>
                    <br />
                    {address.phone}
                  </>
                ) : null}
              </address>
              <div className="mt-4 flex flex-wrap items-start gap-3">
                <ButtonLink href={`/account/addresses?edit=${address.id}`} variant="outline" size="sm">
                  Edit
                </ButtonLink>
                <ActionButton action={deleteAddressAction.bind(null, address.id)} label="Delete" pendingLabel="Deleting…" variant="ghost" size="sm" />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-8 rounded-sm border border-line bg-card p-8 text-ink-soft">No saved addresses yet. Add one to fill checkout faster.</p>
      )}
    </div>
  );
}
