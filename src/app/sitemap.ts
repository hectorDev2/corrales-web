import type { MetadataRoute } from "next";

import { getActiveCategoryOptions, getProducts } from "@/lib/api/products";
import { slugifyCategoryName } from "@/lib/menu/category-routes";
import { SITE_URL } from "@/lib/site";

export const revalidate = 3600;

const STATIC_ROUTES: Array<{ path: string; priority: number; changeFrequency: "daily" | "weekly" | "monthly" }> = [
  { path: "", priority: 1, changeFrequency: "daily" },
  { path: "/menu", priority: 0.9, changeFrequency: "daily" },
  { path: "/promociones", priority: 0.8, changeFrequency: "weekly" },
  { path: "/arma-tu-bandeja", priority: 0.7, changeFrequency: "monthly" },
  { path: "/reservas", priority: 0.7, changeFrequency: "monthly" },
  { path: "/nosotros", priority: 0.6, changeFrequency: "monthly" },
  { path: "/ventas-corporativas", priority: 0.5, changeFrequency: "monthly" },
  { path: "/trabaja-con-nosotros", priority: 0.4, changeFrequency: "monthly" },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const entries: MetadataRoute.Sitemap = STATIC_ROUTES.map((r) => ({
    url: `${SITE_URL}${r.path}`,
    lastModified: now,
    changeFrequency: r.changeFrequency,
    priority: r.priority,
  }));

  try {
    const products = await getProducts();
    for (const p of products) {
      entries.push({
        url: `${SITE_URL}/producto/${p.id}`,
        lastModified: now,
        changeFrequency: "weekly",
        priority: 0.6,
      });
    }
    // Páginas de categoría: candidatas a enlaces de sitio en Google. Solo slugs únicos (los repetidos no resuelven).
    const slugs = (await getActiveCategoryOptions()).map((c) => slugifyCategoryName(c.name));
    for (const slug of slugs.filter((s) => slugs.indexOf(s) === slugs.lastIndexOf(s))) {
      entries.push({ url: `${SITE_URL}/carta/${slug}`, lastModified: now, changeFrequency: "weekly", priority: 0.7 });
    }
  } catch {
    // Si la BD no responde, el sitemap sigue sirviendo las páginas estáticas.
  }

  return entries;
}
