import type { MetadataRoute } from "next";

import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/cocina", "/caja", "/delivery", "/login", "/api/", "/checkout", "/mesa", "/dev"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
