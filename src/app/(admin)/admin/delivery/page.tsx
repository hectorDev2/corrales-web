import type { Metadata } from "next";

import { AdminPage } from "@/components/admin";

export const metadata: Metadata = {
  title: "Delivery — Admin Corrales",
};

export default function Page() {
  return <AdminPage scope="delivery" />;
}
