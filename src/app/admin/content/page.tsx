import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { deleteBannerAction, deleteQualityFeatureAction, saveBannerAction, saveContentTextAction, saveQualityFeatureAction } from "@/actions/admin/store";
import { AdminForm } from "@/components/admin/admin-form";
import { ConfirmCheck, PageHeader, Panel, Table } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { CheckboxField, SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/services/settings";

export const metadata: Metadata = { title: "Content and banners" };

const PLACEMENT = { HOME_HERO: "Home page hero", HOME_PROMO: "Home page promotion", ANNOUNCEMENT: "Announcement bar" } as const;

type Props = { searchParams: Promise<{ banner?: string; feature?: string }> };

function Back() {
  return (
    <p className="mb-3 text-sm">
      <Link href="/admin/content" className="underline underline-offset-4">
        Content and banners
      </Link>
    </p>
  );
}

export default async function AdminContentPage({ searchParams }: Props) {
  await requireAdmin("content");
  const params = await searchParams;
  const [settings, banners, features] = await Promise.all([
    getSettings(),
    db.banner.findMany({ orderBy: [{ placement: "asc" }, { sortOrder: "asc" }] }),
    db.qualityFeature.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);

  if (params.banner) {
    const banner = banners.find((candidate) => candidate.id === params.banner);
    return (
      <>
        <Back />
        <PageHeader title={banner ? "Edit banner" : "Add a banner"} />
        <div className="max-w-2xl space-y-6">
          <Panel>
            <AdminForm key={banner?.id ?? "new"} action={saveBannerAction.bind(null, banner?.id ?? null)} submitLabel={banner ? "Save banner" : "Add banner"} resetOnSuccess={!banner}>
              <SelectField label="Where it appears" name="placement" defaultValue={banner?.placement ?? "HOME_PROMO"}>
                {Object.entries(PLACEMENT).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </SelectField>
              <TextField label="Small heading (optional)" name="eyebrow" defaultValue={banner?.eyebrow ?? ""} maxLength={60} />
              <TextField label="Title" name="title" defaultValue={banner?.title} maxLength={160} required />
              <TextAreaField label="Text (optional)" name="body" defaultValue={banner?.body ?? ""} rows={3} maxLength={400} />
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField label="Button label" name="ctaLabel" defaultValue={banner?.ctaLabel ?? ""} maxLength={40} />
                <TextField label="Button link" name="ctaHref" defaultValue={banner?.ctaHref ?? ""} placeholder="/shop" hint="A site path such as /shop, or a full https:// link." />
              </div>
              <div>
                <label htmlFor="image" className="label">
                  Image (optional)
                </label>
                {banner?.imageUrl ? (
                  <span className="relative mb-2 block aspect-[16/7] w-full max-w-sm overflow-hidden rounded-sm bg-bone">
                    <Image src={banner.imageUrl} alt="" fill sizes="384px" className="object-cover" />
                  </span>
                ) : null}
                <input id="image" type="file" name="image" accept="image/jpeg,image/png,image/webp" className="input" />
                {banner?.imageUrl ? <CheckboxField label="Remove the current image" name="removeImage" className="mt-2" /> : null}
              </div>
              <TextField label="Order" name="sortOrder" type="number" min={0} defaultValue={banner?.sortOrder ?? banners.length} wrapperClassName="max-w-40" />
              <CheckboxField label="Show on the site" name="isActive" defaultChecked={banner?.isActive ?? true} />
            </AdminForm>
          </Panel>
          {banner ? (
            <Panel title="Delete banner">
              <AdminForm action={deleteBannerAction.bind(null, banner.id)} submitLabel="Delete banner" pendingLabel="Deleting…" variant="danger" size="sm">
                <ConfirmCheck />
              </AdminForm>
            </Panel>
          ) : null}
        </div>
      </>
    );
  }

  if (params.feature) {
    const feature = features.find((candidate) => candidate.id === params.feature);
    return (
      <>
        <Back />
        <PageHeader title={feature ? "Edit quality statement" : "Add a quality statement"} description="Publish only statements you can back up. Do not name materials, certifications or standards you have not verified." />
        <div className="max-w-2xl space-y-6">
          <Panel>
            <AdminForm key={feature?.id ?? "new"} action={saveQualityFeatureAction.bind(null, feature?.id ?? null)} submitLabel={feature ? "Save statement" : "Add statement"} resetOnSuccess={!feature}>
              <TextField label="Title" name="title" defaultValue={feature?.title} maxLength={80} required />
              <TextAreaField label="Text" name="body" defaultValue={feature?.body} rows={4} maxLength={600} required />
              <TextField label="Order" name="sortOrder" type="number" min={0} defaultValue={feature?.sortOrder ?? features.length} wrapperClassName="max-w-40" />
              <CheckboxField label="Show on the site" name="isActive" defaultChecked={feature?.isActive ?? false} hint="Off by default. Switch it on once the statement is verified." />
            </AdminForm>
          </Panel>
          {feature ? (
            <Panel title="Delete statement">
              <AdminForm action={deleteQualityFeatureAction.bind(null, feature.id)} submitLabel="Delete statement" pendingLabel="Deleting…" variant="danger" size="sm">
                <ConfirmCheck />
              </AdminForm>
            </Panel>
          ) : null}
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Content and banners" description="Text and banners shown on the storefront. Anything left empty is simply not shown." />
      <div className="space-y-8">
        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-sans text-lg font-semibold tracking-normal">Banners</h2>
            <ButtonLink href="/admin/content?banner=new" size="sm">
              Add banner
            </ButtonLink>
          </div>
          <Table caption="Banners" head={["Banner", "Placement", "Order", "Status"]}>
            {banners.map((banner) => (
              <tr key={banner.id}>
                <td>
                  <Link href={`/admin/content?banner=${banner.id}`} className="font-semibold underline underline-offset-4">
                    {banner.title}
                  </Link>
                  {banner.body ? <span className="line-clamp-1 block text-xs text-muted">{banner.body}</span> : null}
                </td>
                <td>{PLACEMENT[banner.placement]}</td>
                <td className="tabular-nums">{banner.sortOrder}</td>
                <td>
                  <Badge tone={banner.isActive ? "success" : "outline"}>{banner.isActive ? "Shown" : "Hidden"}</Badge>
                </td>
              </tr>
            ))}
          </Table>
        </section>

        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-sans text-lg font-semibold tracking-normal">Quality and craftsmanship statements</h2>
            <ButtonLink href="/admin/content?feature=new" size="sm">
              Add statement
            </ButtonLink>
          </div>
          <Table caption="Quality statements" head={["Statement", "Order", "Status"]}>
            {features.map((feature) => (
              <tr key={feature.id}>
                <td>
                  <Link href={`/admin/content?feature=${feature.id}`} className="font-semibold underline underline-offset-4">
                    {feature.title}
                  </Link>
                  <span className="line-clamp-2 block text-xs text-muted">{feature.body}</span>
                </td>
                <td className="tabular-nums">{feature.sortOrder}</td>
                <td>
                  <Badge tone={feature.isActive ? "success" : "outline"}>{feature.isActive ? "Shown" : "Hidden"}</Badge>
                </td>
              </tr>
            ))}
          </Table>
        </section>

        <Panel title="Brand text" className="max-w-3xl">
          <AdminForm action={saveContentTextAction} submitLabel="Save text">
            <TextField label="Tagline" name="tagline" defaultValue={settings.tagline ?? ""} maxLength={160} />
            <TextAreaField label="Brand story (About page)" name="brandStory" defaultValue={settings.brandStory ?? ""} rows={8} hint="Leave a blank line between paragraphs." />
            <TextAreaField label="Quality page introduction" name="qualityIntro" defaultValue={settings.qualityIntro ?? ""} rows={4} />
            <TextAreaField label="Terms, delivery and returns" name="termsText" defaultValue={settings.termsText ?? ""} rows={10} hint="Have these checked against the law where you sell before publishing." />
          </AdminForm>
        </Panel>
      </div>
    </>
  );
}
