import type { Metadata } from "next";

import { TableOrdersStatus } from "@/components/mesa";

export const metadata: Metadata = {
  title: "Mis pedidos en mesa — Pollería & Fastfood Corrales",
  robots: { index: false },
};

export default function Page() {
  return <TableOrdersStatus />;
}
