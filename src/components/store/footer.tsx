import { MessageCircle } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { NewsletterForm } from "@/components/store/newsletter-form";
import { getCategories } from "@/services/catalog";
import { getSettings } from "@/services/settings";

const help = [
  { href: "/order-tracking", label: "Track an order" },
  { href: "/custom-order", label: "Request a custom order" },
  { href: "/#faq", label: "Common questions" },
  { href: "/account", label: "Your account" },
  { href: "/account/wishlist", label: "Wishlist" },
  { href: "/cart", label: "Cart" },
];

const policies = [
  { href: "/terms", label: "Terms & conditions" },
  { href: "/quality", label: "Quality & craftsmanship" },
];

const link = "text-paper/75 transition-colors hover:text-paper";
const heading = "font-sans text-xs font-semibold uppercase tracking-[0.2em] text-brass-soft";

/** Floating "chat on WhatsApp" button. Renders nothing until a number is saved in the admin settings. */
export async function WhatsAppButton() {
  const { whatsappNumber } = await getSettings();
  if (!whatsappNumber) return null;
  return (
    <a
      href={`https://wa.me/${whatsappNumber}`}
      rel="noopener noreferrer"
      target="_blank"
      className="fixed bottom-20 right-4 z-30 flex items-center gap-2 rounded-full bg-leaf px-4 py-3 text-sm font-semibold text-paper shadow-lg transition-colors hover:bg-leaf-deep lg:bottom-6 lg:right-6"
    >
      <MessageCircle className="size-5" aria-hidden="true" />
      WhatsApp
    </a>
  );
}

/** A link group that folds shut on phones and is always open from tablet width up (see .fold). */
function Group({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  return (
    <nav aria-label={title}>
      <details className="fold group border-b border-paper/12 sm:border-0">
        <summary className={`${heading} flex min-h-12 cursor-pointer list-none items-center justify-between sm:min-h-0 [&::-webkit-details-marker]:hidden`}>
          {title}
          <span aria-hidden="true" className="text-lg leading-none transition-transform group-open:rotate-45 sm:hidden">
            +
          </span>
        </summary>
        <ul className="space-y-2 pb-4 text-sm sm:mt-4 sm:pb-0">
          {links.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className={`${link} inline-block py-1 sm:py-0`}>
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </details>
    </nav>
  );
}

export async function Footer() {
  const [settings, categories] = await Promise.all([getSettings(), getCategories()]);
  const instagram = settings.instagramHandle?.replace(/^@/, "");
  const shop = [
    { href: "/shop", label: "Shop all" },
    ...categories.map((category) => ({ href: `/shop?category=${category.slug}`, label: category.name })),
    { href: "/collections", label: "Collections" },
    { href: "/customized", label: "Personalised pieces" },
    { href: "/premium", label: "Premium collection" },
  ];

  return (
    <footer className="mt-auto bg-ink text-paper">
      <div className="container-page grid gap-8 border-b border-paper/12 py-12 lg:grid-cols-2 lg:items-end lg:py-14">
        <div>
          <p className="eyebrow text-brass-soft">Newsletter</p>
          <h2 className="mt-3 max-w-md text-3xl md:text-4xl">New pieces and pre-order openings, first.</h2>
        </div>
        <NewsletterForm />
      </div>

      <div className="container-page grid gap-x-10 gap-y-2 py-10 sm:grid-cols-2 sm:gap-y-10 sm:py-14 lg:grid-cols-[1.3fr_1fr_1fr_1fr]">
        <div className="pb-6 sm:pb-0">
          <Image src="/brand/logo.png" alt={settings.storeName} width={900} height={305} className="h-12 w-auto invert" />
          {settings.tagline ? <p className="mt-4 max-w-xs text-sm text-paper/70">{settings.tagline}</p> : null}
          <h3 className={`${heading} mt-6`}>Contact</h3>
          <ul className="mt-3 space-y-1.5 text-sm">
            {settings.supportEmail ? (
              <li>
                <a href={`mailto:${settings.supportEmail}`} className={link}>
                  {settings.supportEmail}
                </a>
              </li>
            ) : null}
            {settings.supportPhone ? (
              <li>
                <a href={`tel:${settings.supportPhone.replace(/\s+/g, "")}`} className={link}>
                  {settings.supportPhone}
                </a>
              </li>
            ) : null}
            {settings.whatsappNumber ? (
              <li>
                <a href={`https://wa.me/${settings.whatsappNumber}`} rel="noopener noreferrer" target="_blank" className={link}>
                  WhatsApp +{settings.whatsappNumber}
                </a>
              </li>
            ) : null}
            {instagram ? (
              <li>
                <a href={`https://www.instagram.com/${instagram}/`} rel="noopener noreferrer" target="_blank" className={link}>
                  Instagram @{instagram}
                </a>
              </li>
            ) : null}
            {settings.facebookUrl ? (
              <li>
                <a href={settings.facebookUrl} rel="noopener noreferrer" target="_blank" className={link}>
                  Facebook
                </a>
              </li>
            ) : null}
            <li>
              <Link href="/order-tracking" className="font-semibold text-paper underline decoration-brass-soft underline-offset-4">
                Track an order
              </Link>
            </li>
          </ul>
        </div>

        <Group title="Shop" links={shop} />
        <Group title="Help" links={help} />
        <Group title="Policies" links={policies} />
      </div>

      <div className="container-page border-t border-paper/12 py-6 text-xs text-paper/60">
        © {new Date().getFullYear()} {settings.storeName}. All rights reserved.
      </div>
    </footer>
  );
}
