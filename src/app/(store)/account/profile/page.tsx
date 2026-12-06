import type { Metadata } from "next";
import { ChangePasswordForm, ProfileForm } from "@/components/store/auth-forms";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Profile & password" };

export default async function ProfilePage() {
  const user = await requireUser("/account/profile");

  return (
    <div className="max-w-xl space-y-14">
      <section aria-labelledby="profile-title">
        <h1 id="profile-title" className="text-4xl md:text-5xl">
          Profile
        </h1>
        <div className="mt-8">
          <ProfileForm name={user.name} phone={user.phone} email={user.email} />
        </div>
      </section>
      <section aria-labelledby="password-title">
        <h2 id="password-title" className="text-3xl">
          Password
        </h2>
        <p className="mt-2 text-sm text-muted">Changing your password signs you out on your other devices.</p>
        <div className="mt-6">
          <ChangePasswordForm email={user.email} />
        </div>
      </section>
    </div>
  );
}
