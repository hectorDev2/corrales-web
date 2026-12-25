import type { Metadata } from "next";

import { AdminDeliveryRankingPage } from "@/components/admin";

export const metadata: Metadata = {
  title: "Ranking de entregas — Admin Corrales",
};

export default function Page() {
  return <AdminDeliveryRankingPage />;
}
