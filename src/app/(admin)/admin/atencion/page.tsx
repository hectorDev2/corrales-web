import type { Metadata } from "next";

import { AdminStorePage } from "@/components/admin";

export const metadata: Metadata = {
  title: "Atención de pedidos — Admin Corrales",
};

export default function Page() {
  return <AdminStorePage />;
}
