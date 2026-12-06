import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/utils";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Private or per-visitor pages: nothing useful to index.
      disallow: ["/admin", "/account", "/api", "/cart", "/checkout", "/orders/", "/custom-order/", "/login", "/register", "/forgot-password", "/reset-password"],
    },
    sitemap: siteUrl("/sitemap.xml"),
  };
}
