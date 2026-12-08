import { NextRequest, NextResponse } from "next/server";

import {
  cancelPendingOrder,
  chargeCulqi,
  isValidPaymentItems,
  type PaymentItem,
  readOrderAmount,
} from "@/lib/payment/culqi-server";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import type { Json } from "@/types/database.types";

interface TablePaymentRequest {
  token: string;
  email: string;
  tableToken: string;
  customerName?: string;
  customerNotes?: string;
  items: PaymentItem[];
}

/**
 * Pedido en mesa por QR: se crea solo desde aquí (el cliente ya no puede crearlo
 * directamente) y se cobra con Culqi antes de quedar en cocina. Si el cobro falla,
 * el pedido se cancela.
 */
export async function POST(req: NextRequest) {
  const body = (await req.json()) as Partial<TablePaymentRequest>;
  const { token, email, tableToken, customerName, customerNotes, items } = body;

  if (
    typeof token !== "string" ||
    !token ||
    typeof email !== "string" ||
    !email ||
    typeof tableToken !== "string" ||
    !tableToken ||
    (customerName !== undefined && typeof customerName !== "string") ||
    (customerNotes !== undefined && typeof customerNotes !== "string") ||
    !isValidPaymentItems(items)
  ) {
    return NextResponse.json({ error: "Parámetros inválidos." }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data: orderNumber, error: orderError } = await admin.rpc("create_table_order", {
    p_table_token: tableToken,
    p_customer_name: customerName?.trim() ?? "",
    p_customer_notes: customerNotes?.trim() ?? "",
    p_items: items as unknown as Json,
    p_payment_method: "culqi",
  });

  if (orderError || typeof orderNumber !== "number") {
    console.error(
      "Table payment order validation error:",
      JSON.stringify({
        code: orderError?.code,
        message: orderError?.message,
        details: orderError?.details,
        hint: orderError?.hint,
        orderNumber,
      }),
    );
    const message =
      orderError?.message === "Mesa no disponible."
        ? "Esta mesa no está disponible. Pide ayuda al mozo."
        : "No se pudo validar el pedido.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const { orderId, amount, valid, error: orderReadError } = await readOrderAmount(
    admin,
    orderNumber,
  );
  if (!valid || !orderId) {
    if (orderId) await cancelPendingOrder(admin, orderId);
    console.error("Table payment order total error:", orderReadError);
    return NextResponse.json(
      { error: "No se pudo validar el importe del pedido." },
      { status: 400 },
    );
  }

  const charge = await chargeCulqi({
    amount,
    email,
    token,
    description: "Pedido en mesa Pollería Corrales",
  });

  if (charge.status === "unreachable") {
    await cancelPendingOrder(admin, orderId);
    return NextResponse.json(
      { error: "No pudimos confirmar el pago. Intenta nuevamente." },
      { status: 502 },
    );
  }

  if (charge.status === "rejected") {
    await cancelPendingOrder(admin, orderId);
    return NextResponse.json({ error: charge.message }, { status: 400 });
  }

  return NextResponse.json({ chargeId: charge.chargeId, orderNumber });
}
