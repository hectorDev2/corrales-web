import type { Metadata } from "next";

import { AdminDeliveryDetailPage } from "@/components/admin";

export const metadata: Metadata = {
  title: "Detalle de delivery — Admin Corrales",
};

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AdminDeliveryDetailPage id={id} />;
}
