import type { Metadata } from "next";
import { notFound } from "next/navigation";

import type { RestaurantTable, TableActiveOrder, TableOrderStatus } from "@/lib/api/tables";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import type { AdminOrder, DeliveryProfile } from "@/types/admin";

import { AdminDemo } from "./AdminDemo";

export const metadata: Metadata = {
  title: "Admin demo — Corrales",
  robots: { index: false, follow: false },
};

// Página SOLO de desarrollo: muestra los componentes reales del panel con los datos
// de prueba de la base, sin pasar por el login. Sirve para capturas del trailer.
export const dynamic = "force-dynamic";

async function load() {
  const db = createSupabaseAdminClient();

  const [ordersRes, tablesRes, tableOrdersRes, ridersRes] = await Promise.all([
    db
      .from("orders")
      .select(`
        id, order_number, status, delivery_type, customer_name, customer_phone,
        customer_address, customer_notes, customer_location_url, payment_method,
        total, assigned_to, created_at,
        profiles!orders_assigned_to_fkey ( full_name ),
        restaurant_tables ( label ),
        order_items ( id, product_name, variant_label, quantity, unit_price, products ( station ) ),
        invoices ( id, series, number, sunat_status, pdf_url )
      `)
      .not("status", "in", '("entregado","cancelado")')
      .order("created_at", { ascending: false })
      .limit(12),
    db
      .from("restaurant_tables")
      .select("id, label, zone, capacity, pos_x, pos_y, rotation, qr_token, is_active")
      .order("zone", { ascending: true })
      .order("label", { ascending: true }),
    db
      .from("orders")
      .select("id, order_number, table_id, status, total, created_at, order_items ( id, product_name, variant_label, quantity )")
      .not("table_id", "is", null)
      .in("status", ["pendiente", "preparando", "listo"])
      .order("created_at", { ascending: true }),
    db.from("profiles").select("id, full_name").eq("role", "delivery").eq("is_active", true),
  ]);

  const orders: AdminOrder[] = (ordersRes.data ?? []).map((row) => ({
    ...row,
    assigned_profile: row.profiles as { full_name: string } | null,
    table_label: (row.restaurant_tables as { label: string } | null)?.label ?? null,
    items: (
      (row.order_items as unknown as Array<
        Omit<AdminOrder["items"][number], "station"> & {
          products: { station: AdminOrder["items"][number]["station"] } | null;
        }
      >) ?? []
    ).map(({ products, ...item }) => ({ ...item, station: products?.station ?? "cocina" })),
    invoice: ((row.invoices as AdminOrder["invoice"][]) ?? [])[0] ?? null,
  })) as AdminOrder[];

  const tables = (tablesRes.data ?? []) as unknown as RestaurantTable[];

  const tableOrders: TableActiveOrder[] = (tableOrdersRes.data ?? []).map((row) => ({
    id: row.id,
    order_number: row.order_number,
    table_id: row.table_id as string,
    status: row.status as TableOrderStatus,
    total: row.total,
    created_at: row.created_at,
    items: (row.order_items as TableActiveOrder["items"]) ?? [],
  }));

  const riders = (ridersRes.data ?? []) as DeliveryProfile[];

  return { orders, tables, tableOrders, riders };
}

export default async function AdminDemoPage({
  searchParams,
}: {
  searchParams: Promise<{ v?: string; canal?: string }>;
}) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { v, canal } = await searchParams;
  const data = await load();
  return (
    <AdminDemo
      view={v === "mesas" ? "mesas" : "pedidos"}
      initialChannel={canal === "delivery" || canal === "llevar" ? canal : "mesa"}
      {...data}
    />
  );
}
