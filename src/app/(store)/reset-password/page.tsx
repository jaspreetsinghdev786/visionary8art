import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "@/components/store/auth-forms";

// The token is in the URL: keep it out of search engines and out of Referer headers.
export const metadata: Metadata = { title: "Choose a new password", robots: { index: false, follow: false }, referrer: "no-referrer" };

type Props = { searchParams: Promise<{ token?: string }> };

export default async function ResetPasswordPage({ searchParams }: Props) {
  const { token } = await searchParams;

  return (
    <div className="container-page max-w-md py-14 lg:py-20">
      <h1 className="text-4xl md:text-5xl">Choose a new password</h1>
      {token ? (
        <div className="mt-8">
          <ResetPasswordForm token={token} />
        </div>
      ) : (
        <p className="mt-4 text-ink-soft">
          This link is missing its reset code.{" "}
          <Link href="/forgot-password" className="font-semibold underline decoration-brass underline-offset-4">
            Request a new link
          </Link>
          .
        </p>
      )}
    </div>
  );
}
