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

// Solo datos verificados. Falta agregar address, telephone y openingHours
// cuando el negocio confirme los reales (los del footer son de ejemplo).
const RESTAURANT_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "Restaurant",
  name: SITE_NAME,
  url: SITE_URL,
  description: SITE_DESCRIPTION,
  servesCuisine: ["Pollo a la brasa", "Parrillas", "Comida rápida"],
  acceptsReservations: true,
  hasMenu: `${SITE_URL}/menu`,
};

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(RESTAURANT_JSON_LD).replace(/</g, "\\u003c"),
        }}
      />
      <h1 className="sr-only">
        {SITE_NAME}: pollo a la brasa, parrillas y comida rápida con delivery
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
