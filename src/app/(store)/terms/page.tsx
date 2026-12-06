import type { Metadata } from "next";
import { PageHero } from "@/components/store/page-hero";
import { getSettings } from "@/services/settings";

export const metadata: Metadata = { title: "Terms & conditions", alternates: { canonical: "/terms" } };

export default async function TermsPage() {
  const settings = await getSettings();
  return (
    <>
      <PageHero title="Terms & conditions" crumbs={[{ label: "Terms" }]} />
      <div className="container-page max-w-3xl py-14">
        {settings.termsText ? (
          <div className="space-y-5 text-ink-soft">
            {settings.termsText.split(/\n{2,}/).map((paragraph) => (
              <p key={paragraph.slice(0, 40)} className="whitespace-pre-line">
                {paragraph}
              </p>
            ))}
          </div>
        ) : (
          // The business has not written its terms yet. Nothing is invented here.
          <p className="text-ink-soft">
            The terms for {settings.storeName} have not been published yet.
            {settings.supportEmail ? (
              <>
                {" "}
                For any question about an order, write to{" "}
                <a href={`mailto:${settings.supportEmail}`} className="underline decoration-brass underline-offset-4">
                  {settings.supportEmail}
                </a>
                .
              </>
            ) : null}
          </p>
        )}
      </div>
    </>
  );
}
