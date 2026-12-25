import type { Metadata } from "next";

import { AdminOrderHistoryPage } from "@/components/admin";

export const metadata: Metadata = {
  title: "Historial de delivery — Admin Corrales",
};

export default function Page() {
  return <AdminOrderHistoryPage scope="delivery" />;
}
