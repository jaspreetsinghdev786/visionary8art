import type { Metadata, Viewport } from "next";
import { Hanken_Grotesk, Libre_Caslon_Text, Marcellus } from "next/font/google";
import { getSettings } from "@/services/settings";
import { siteUrl } from "@/lib/utils";
import "./globals.css";

const display = Marcellus({ variable: "--font-display-face", weight: "400", subsets: ["latin"], display: "swap" });
// Hero headline only: a serif with a true italic for the accent line.
const hero = Libre_Caslon_Text({ variable: "--font-hero-face", weight: "400", style: ["normal", "italic"], subsets: ["latin"], display: "swap" });
const body = Hanken_Grotesk({ variable: "--font-body", subsets: ["latin"], display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  const title = settings.seoTitle ?? `${settings.storeName} | Personalised decor, keepsakes and gifts`;
  const description =
    settings.seoDescription ??
    "Personalised wall art, key holders, clocks, signs and keepsakes from Visionary8Art. Made to order around your name, photos and story.";
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: title, template: `%s | ${settings.storeName}` },
    description,
    alternates: { canonical: "/" },
    openGraph: { type: "website", siteName: settings.storeName, title, description, url: "/" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export const viewport: Viewport = { themeColor: "#f6f1e8", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${hero.variable} ${body.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
