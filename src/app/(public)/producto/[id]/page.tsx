import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import { ProductDetailPage } from "@/components/products/ProductDetailPage";
import { getProductById } from "@/lib/api/products";
import { SITE_NAME } from "@/lib/site";

// Una sola consulta por petición para metadata y página.
const getProduct = cache(getProductById);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const product = await getProduct((await params).id);
  if (!product) return { robots: { index: false } };
  const description = product.description?.trim() || `Pide ${product.name} online en ${SITE_NAME}.`;
  return {
    title: `${product.name} — ${SITE_NAME}`,
    description,
    alternates: { canonical: `/producto/${product.id}` },
    // Las fichas no van a Google; follow para que los enlaces sigan contando.
    robots: { index: false, follow: true },
    openGraph: { title: product.name, description, images: product.image.src ? [product.image.src] : undefined },
  };
}

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const product = await getProduct(id);
  if (!product) notFound();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description || undefined,
    image: product.image.src || undefined,
    offers: {
      "@type": "Offer",
      priceCurrency: "PEN",
      price: product.variants[0]?.price,
      availability: product.variants[0]?.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <ProductDetailPage product={product} />
    </>
  );
}
