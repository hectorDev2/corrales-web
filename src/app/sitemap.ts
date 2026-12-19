import type { MetadataRoute } from "next";

import { SITE_URL } from "@/lib/site";

// Solo las páginas que queremos en Google (más la portada).
const ROUTES = [
  "",
  "/menu",
  "/promociones",
  "/reservas",
  "/ventas-corporativas",
  "/nosotros",
  "/arma-tu-bandeja",
];

export default function sitemap(): MetadataRoute.Sitemap {
  return ROUTES.map((path) => ({ url: `${SITE_URL}${path}` }));
}
