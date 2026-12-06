"use client";

import { PasswordField } from "@/components/ui/password-field";
import Link from "next/link";
import { changePasswordAction, forgotPasswordAction, loginAction, registerAction, resetPasswordAction, updateProfileAction } from "@/actions/auth";
import { useFormAction } from "@/components/ui/use-form-action";
import { Button } from "@/components/ui/button";
import { CheckboxField, FormMessage, TextField } from "@/components/ui/field";

export function LoginForm({ next }: { next?: string }) {
  const { state, action, pending, onSubmit } = useFormAction(loginAction);
  return (
    <form action={action} onSubmit={onSubmit} className="space-y-4">
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <TextField label="Email" name="email" type="email" autoComplete="username" spellCheck={false} errors={state.errors?.email} required />
      <PasswordField label="Password" name="password" autoComplete="current-password" errors={state.errors?.password} required />
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
      <FormMessage state={state} />
      <p className="text-sm">
        <Link href="/forgot-password" className="underline decoration-brass underline-offset-4">
          Forgot your password?
        </Link>
      </p>
    </form>
  );
}

export function RegisterForm({ next }: { next?: string }) {
  const { state, action, pending, onSubmit } = useFormAction(registerAction);
  return (
    <form action={action} onSubmit={onSubmit} className="space-y-4">
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <TextField label="Full name" name="name" autoComplete="name" errors={state.errors?.name} required />
      <TextField label="Email" name="email" type="email" autoComplete="username" spellCheck={false} errors={state.errors?.email} required />
      <PasswordField label="Password" name="password" autoComplete="new-password" minLength={10} hint="At least 10 characters. A password manager can create one for you." errors={state.errors?.password} required />
      <CheckboxField label="Email me about new pieces and pre-order openings" name="marketing" />
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Creating account…" : "Create account"}
      </Button>
      <FormMessage state={state} />
    </form>
  );
}

export function ForgotPasswordForm() {
  const { state, action, pending, onSubmit } = useFormAction(forgotPasswordAction);
  return (
    <form action={action} onSubmit={onSubmit} className="space-y-4">
      <TextField label="Email" name="email" type="email" autoComplete="username" spellCheck={false} errors={state.errors?.email} required />
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Sending…" : "Send reset link"}
      </Button>
      <FormMessage state={state} />
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const { state, action, pending, onSubmit } = useFormAction(resetPasswordAction);
  return (
    <form action={action} onSubmit={onSubmit} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <PasswordField label="New password" name="password" autoComplete="new-password" minLength={10} hint="At least 10 characters." errors={state.errors?.password} required />
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Saving…" : "Set new password"}
      </Button>
      <FormMessage state={state} />
    </form>
  );
}

export function ProfileForm({ name, phone, email }: { name: string; phone: string | null; email: string }) {
  const { state, action, pending, onSubmit } = useFormAction(updateProfileAction);
  return (
    <form action={action} onSubmit={onSubmit} className="space-y-4">
      <TextField label="Email" name="email-display" type="email" defaultValue={email} disabled hint="Contact us to change the email on your account." />
      <TextField label="Full name" name="name" autoComplete="name" defaultValue={name} errors={state.errors?.name} required />
      <TextField label="Phone (optional)" name="phone" type="tel" autoComplete="tel" defaultValue={phone ?? ""} errors={state.errors?.phone} />
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save profile"}
      </Button>
      <FormMessage state={state} />
    </form>
  );
}

export function ChangePasswordForm({ email }: { email: string }) {
  const { state, action, pending, onSubmit } = useFormAction(changePasswordAction);
  return (
    <form action={action} onSubmit={onSubmit} className="space-y-4">
      {/* Lets password managers attach the new password to the right account. */}
      <input type="email" name="username" autoComplete="username" defaultValue={email} readOnly className="visually-hidden" tabIndex={-1} aria-hidden="true" />
      <PasswordField label="Current password" name="current" autoComplete="current-password" errors={state.errors?.current} required />
      <PasswordField label="New password" name="password" autoComplete="new-password" minLength={10} hint="At least 10 characters." errors={state.errors?.password} required />
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Change password"}
      </Button>
      <FormMessage state={state} />
    </form>
  );
}
