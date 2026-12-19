import type { Metadata } from "next";
import { Suspense } from "react";

import {
  AppDownloadBanner,
  HomeLoadingSkeleton,
  KfcHeroSlider,
  KfcProductCarousel,
  LocationModal,
  SavingsCategories,
} from "@/components/home";
import { getProducts } from "@/lib/api/products";
import { getHomeSavingsSettings } from "@/lib/api/settings";
import { getSlides } from "@/lib/api/slider";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";
import { GEO, MAPS_URL, WHATSAPP_NUMBER } from "@/lib/site";

// Solo datos verificados. Falta agregar address, telephone y openingHours
// cuando el negocio confirme los reales (los del footer son de ejemplo).
export const metadata: Metadata = {
  title: { absolute: "Pollería Corrales Cusco — Pollo a la brasa, parrillas y delivery" },
  description:
    "Pollería Corrales en Cusco: pollo a la brasa, parrillas, mollejitas y comida rápida. Pide online para delivery, recojo o en mesa.",
  alternates: { canonical: "/" },
};

// Nombre del sitio para el resultado de Google.
const WEBSITE_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Pollería Corrales",
  alternateName: ["Corrales", "Pollería Corrales Cusco"],
  url: SITE_URL,
};

const RESTAURANT_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "Restaurant",
  name: SITE_NAME,
  url: SITE_URL,
  description: SITE_DESCRIPTION,
  servesCuisine: ["Pollo a la brasa", "Parrillas", "Comida rápida"],
  acceptsReservations: true,
  hasMenu: `${SITE_URL}/menu`,
  areaServed: "Cusco, Perú",
  address: {
    "@type": "PostalAddress",
    streetAddress: "Pedro Vilca Apaza",
    addressLocality: "Cusco",
    postalCode: "08002",
    addressCountry: "PE",
  },
  telephone: `+${WHATSAPP_NUMBER}`,
  geo: { "@type": "GeoCoordinates", ...GEO },
  hasMap: MAPS_URL,
  priceRange: "S/ 1-40",
  openingHoursSpecification: {
    "@type": "OpeningHoursSpecification",
    dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
    opens: "13:00",
    closes: "22:00",
  },
};

export default function Home() {
  return (
    <>
      {[WEBSITE_JSON_LD, RESTAURANT_JSON_LD].map((data) => (
        <script
          key={data["@type"]}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
        />
      ))}
      <h1 className="sr-only">
        {SITE_NAME} en Cusco: pollo a la brasa, parrillas y comida rápida con delivery
      </h1>
      <Suspense fallback={<HomeLoadingSkeleton />}>
        <HomeContent />
      </Suspense>
    </>
  );
}

async function HomeContent() {
  const [slides, products, homeSavings] = await Promise.all([
    getSlides(),
    getProducts(),
    getHomeSavingsSettings(),
  ]);

  const visibleSlides = slides.filter((slide) => slide.type === "custom" || slide.image_url);

  return (
    <>
      <KfcHeroSlider slides={visibleSlides} />
      <div className="md:px-margin-desktop mx-auto max-w-[1280px] overflow-hidden px-4">
        {/* Hero Slider */}

        {/* Promos Grupales */}
        <KfcProductCarousel
          title="Promos Grupales 🔥"
          products={products.slice(0, 8)}
          href="/menu"
        />

        {/* Category Grid: Ahorrar nunca fue tan rico */}
        <SavingsCategories settings={homeSavings} />

        {/* Lo más top del momento */}
        <KfcProductCarousel title="Lo más top del momento 🔥" products={products} href="/menu" />

        {/* App Download Banner */}
        <AppDownloadBanner />

        {/* Location Modal */}
        <LocationModal />
      </div>
    </>
  );
}
