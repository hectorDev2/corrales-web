import type { Metadata } from "next";

import { AdminJobApplicationsPage } from "@/components/admin";

export const metadata: Metadata = {
  title: "Postulaciones — Admin Corrales",
};

export default function Page() {
  return <AdminJobApplicationsPage />;
}
