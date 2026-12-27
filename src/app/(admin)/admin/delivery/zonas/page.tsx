import type { Metadata } from "next";

import { AdminDeliveryZonesPage } from "@/components/admin";

export const metadata: Metadata = {
  title: "Zonas de delivery — Admin Corrales",
};

export default function Page() {
  return <AdminDeliveryZonesPage />;
}
