import { supabase } from "@/lib/supabase";

export interface CashierOrder {
  id: string;
  order_number: number;
  status: "pendiente" | "preparando" | "listo" | "entregado";
  payment_method: "cash" | "pos" | "culqi" | "yape";
  total: number;
  cash_tendered: number | null;
  paid_at: string | null;
  created_at: string;
  table_label: string;
}

/** Vuelto a entregar; null si no es efectivo o falta el dato. */
export function changeDue(o: Pick<CashierOrder, "payment_method" | "total" | "cash_tendered">) {
  if (o.payment_method !== "cash" || o.cash_tendered === null) return null;
  return Math.max(0, Math.round((o.cash_tendered - o.total) * 100) / 100);
}

/** Efectivo/POS que el cajero aún no confirma. */
export function isUnpaid(o: Pick<CashierOrder, "payment_method" | "paid_at">) {
  return (o.payment_method === "cash" || o.payment_method === "pos") && !o.paid_at;
}

export async function getCashierOrders(): Promise<CashierOrder[]> {
  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, order_number, status, payment_method, total, cash_tendered, paid_at, created_at, restaurant_tables ( label )",
    )
    .not("table_id", "is", null)
    .neq("status", "cancelado")
    // Activos, o ya servidos pero sin cobrar.
    .or("status.in.(pendiente,preparando,listo),and(paid_at.is.null,payment_method.in.(cash,pos))")
    .order("created_at", { ascending: true });

  if (error) throw error;
  return data.map((row) => ({
    ...row,
    table_label: (row.restaurant_tables as { label: string } | null)?.label ?? "?",
  })) as unknown as CashierOrder[];
}

export async function confirmPayment(orderId: string): Promise<void> {
  const { data, error } = await supabase.rpc("confirm_table_payment", { p_order_id: orderId });
  if (error) throw error;
  if (!data) throw new Error("El pedido ya estaba cobrado.");
}
