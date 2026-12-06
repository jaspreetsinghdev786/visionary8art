import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/store/auth-forms";
import { getUser, isStaff } from "@/lib/auth";
import { safeNext } from "@/lib/validation";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

type Props = { searchParams: Promise<{ next?: string; reset?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const { next, reset } = await searchParams;
  const user = await getUser();
  if (user) redirect(safeNext(next, isStaff(user.role) ? "/admin" : "/account"));
  const target = next ? safeNext(next) : undefined;

  return (
    <div className="container-page max-w-md py-14 lg:py-20">
      <h1 className="text-4xl md:text-5xl">Sign in</h1>
      {reset ? (
        <p className="mt-4 rounded-sm border border-success/30 bg-success/8 px-3 py-2 text-sm font-medium text-success" role="status">
          Your password has been changed. Sign in with the new one.
        </p>
      ) : null}
      <div className="mt-8">
        <LoginForm next={target} />
      </div>
      <p className="mt-8 border-t border-line pt-6 text-sm text-ink-soft">
        New here?{" "}
        <Link href={target ? `/register?next=${encodeURIComponent(target)}` : "/register"} className="font-semibold underline decoration-brass underline-offset-4">
          Create an account
        </Link>
        . You can also check out as a guest.
      </p>
    </div>
  );
}
