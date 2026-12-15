import { NextRequest, NextResponse } from "next/server";

import { cancelPendingOrder, isValidPaymentItems, readOrderAmount } from "@/lib/payment/culqi-server";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import type { Json } from "@/types/database.types";

/**
 * Pedido en mesa que se paga en caja: efectivo (con cuánto paga el cliente, para
 * calcular el vuelto) o tarjeta con el POS del cajero. Queda "por cobrar" hasta
 * que el cajero lo confirme.
 */
export async function POST(req: NextRequest) {
  const { tableToken, customerName, customerNotes, items, paymentMethod, cashTendered } =
    (await req.json()) as Record<string, unknown>;

  if (
    typeof tableToken !== "string" ||
    !tableToken ||
    (paymentMethod !== "cash" && paymentMethod !== "pos") ||
    (customerName !== undefined && typeof customerName !== "string") ||
    (customerNotes !== undefined && typeof customerNotes !== "string") ||
    (cashTendered !== undefined && (typeof cashTendered !== "number" || !Number.isFinite(cashTendered))) ||
    !isValidPaymentItems(items)
  ) {
    return NextResponse.json({ error: "Parámetros inválidos." }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data: orderNumber, error } = await admin.rpc("create_table_order", {
    p_table_token: tableToken,
    p_customer_name: customerName?.trim() ?? "",
    p_customer_notes: customerNotes?.trim() ?? "",
    p_items: items as unknown as Json,
    p_payment_method: paymentMethod,
  });

  if (error || typeof orderNumber !== "number") {
    console.error("Counter order error:", error?.code, error?.message);
    const message =
      error?.message === "Mesa no disponible."
        ? "Esta mesa no está disponible. Pide ayuda al mozo."
        : "No se pudo validar el pedido.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const { orderId, amount, valid } = await readOrderAmount(admin, orderNumber);
  const total = amount / 100;
  const tendered = paymentMethod === "cash" ? cashTendered : undefined;

  if (!valid || !orderId || (paymentMethod === "cash" && (typeof tendered !== "number" || tendered < total))) {
    if (orderId) await cancelPendingOrder(admin, orderId);
    return NextResponse.json(
      { error: paymentMethod === "cash" ? "El billete no alcanza para el total." : "No se pudo validar el importe." },
      { status: 400 },
    );
  }

  if (tendered !== undefined) {
    const { error: updateError } = await admin
      .from("orders")
      .update({ cash_tendered: tendered })
      .eq("id", orderId);
    if (updateError) {
      await cancelPendingOrder(admin, orderId);
      return NextResponse.json({ error: "No se pudo registrar el pedido." }, { status: 500 });
    }
  }

  return NextResponse.json({ orderNumber });
}
