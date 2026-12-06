import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/store/auth-forms";
import { getUser } from "@/lib/auth";
import { safeNext } from "@/lib/validation";

export const metadata: Metadata = { title: "Create an account", robots: { index: false } };

type Props = { searchParams: Promise<{ next?: string }> };

export default async function RegisterPage({ searchParams }: Props) {
  const { next } = await searchParams;
  if (await getUser()) redirect(safeNext(next));
  const target = next ? safeNext(next) : undefined;

  return (
    <div className="container-page max-w-md py-14 lg:py-20">
      <h1 className="text-4xl md:text-5xl">Create an account</h1>
      <p className="mt-3 text-ink-soft">Keep your orders, pre-orders, custom requests, addresses and wishlist in one place.</p>
      <div className="mt-8">
        <RegisterForm next={target} />
      </div>
      <p className="mt-8 border-t border-line pt-6 text-sm text-ink-soft">
        Already have an account?{" "}
        <Link href={target ? `/login?next=${encodeURIComponent(target)}` : "/login"} className="font-semibold underline decoration-brass underline-offset-4">
          Sign in
        </Link>
      </p>
    </div>
  );
}
