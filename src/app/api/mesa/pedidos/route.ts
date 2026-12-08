import { NextRequest, NextResponse } from "next/server";

import { createSupabaseAdminClient } from "@/lib/supabase-admin";

/** Estado público de un pedido de mesa: sin datos personales del cliente. */
export interface TableOrderStatus {
  order_number: number;
  status: "pendiente" | "preparando" | "listo" | "en_camino" | "entregado" | "cancelado";
  created_at: string;
  total: number;
  items: { name: string; variant: string | null; quantity: number }[];
}

const MAX_ORDERS = 10;
const LOOKBACK_HOURS = 12;

/**
 * GET /api/mesa/pedidos?mesa=<qr_token>&n=12,13
 * Devuelve el estado de esos pedidos solo si pertenecen a esa mesa y son de las
 * últimas horas. Quien tiene el QR de la mesa puede ver el avance de sus pedidos.
 */
export async function GET(req: NextRequest) {
  const tableToken = req.nextUrl.searchParams.get("mesa")?.trim() ?? "";
  const numbers = (req.nextUrl.searchParams.get("n") ?? "")
    .split(",")
    .map((v) => Number(v))
    .filter((v) => Number.isSafeInteger(v) && v > 0)
    .slice(0, MAX_ORDERS);

  if (!tableToken || numbers.length === 0) {
    return NextResponse.json({ error: "Parámetros inválidos." }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data: table } = await admin
    .from("restaurant_tables")
    .select("id")
    .eq("qr_token", tableToken)
    .eq("is_active", true)
    .maybeSingle();

  if (!table) {
    return NextResponse.json({ error: "Mesa no disponible." }, { status: 404 });
  }

  const since = new Date(Date.now() - LOOKBACK_HOURS * 3600 * 1000).toISOString();
  const { data, error } = await admin
    .from("orders")
    .select(
      "order_number, status, created_at, total, order_items ( product_name, variant_label, quantity )",
    )
    .eq("table_id", table.id)
    .in("order_number", numbers)
    .gte("created_at", since)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Table order status error:", error);
    return NextResponse.json({ error: "No se pudo consultar el pedido." }, { status: 500 });
  }

  const orders: TableOrderStatus[] = (data ?? []).map((o) => ({
    order_number: o.order_number,
    status: o.status as TableOrderStatus["status"],
    created_at: o.created_at,
    total: Number(o.total),
    items: (
      (o.order_items as
        { product_name: string; variant_label: string | null; quantity: number }[] | null) ?? []
    ).map((i) => ({ name: i.product_name, variant: i.variant_label, quantity: i.quantity })),
  }));

  return NextResponse.json({ orders }, { headers: { "Cache-Control": "no-store" } });
}
