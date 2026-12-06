import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "@/components/store/auth-forms";

export const metadata: Metadata = { title: "Reset your password", robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <div className="container-page max-w-md py-14 lg:py-20">
      <h1 className="text-4xl md:text-5xl">Reset your password</h1>
      <p className="mt-3 text-ink-soft">Enter the email on your account and we will send a link to choose a new password.</p>
      <div className="mt-8">
        <ForgotPasswordForm />
      </div>
      <p className="mt-8 border-t border-line pt-6 text-sm">
        <Link href="/login" className="font-semibold underline decoration-brass underline-offset-4">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
