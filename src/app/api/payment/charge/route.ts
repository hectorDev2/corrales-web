import { NextRequest, NextResponse } from "next/server";

import {
  cancelPendingOrder,
  chargeCulqi,
  CUSTOMER_ERRORS,
  type PaymentItem,
  readOrderAmount,
} from "@/lib/payment/culqi-server";
import { receiptColumns } from "@/lib/receipt";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import type { Json } from "@/types/database.types";

interface PaymentRequest {
  token: string;
  email: string;
  deliveryType: "delivery" | "pickup";
  customerName: string;
  customerPhone: string;
  customerAddress?: string;
  customerNotes?: string;
  customerLocationUrl?: string;
  items: PaymentItem[];
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const {
    token,
    email,
    deliveryType,
    customerName,
    customerPhone,
    customerAddress,
    customerNotes,
    customerLocationUrl,
    items,
  } = body as Partial<PaymentRequest>;

  const receipt = receiptColumns(body);

  if (
    !receipt ||
    typeof token !== "string" ||
    !token ||
    typeof email !== "string" ||
    !email ||
    (deliveryType !== "delivery" && deliveryType !== "pickup") ||
    typeof customerName !== "string" ||
    customerName.trim().length < 3 ||
    typeof customerPhone !== "string" ||
    !/^\d{9}$/.test(customerPhone) ||
    (deliveryType === "delivery" &&
      (typeof customerAddress !== "string" || customerAddress.trim().length < 5)) ||
    !Array.isArray(items) ||
    items.length === 0
  ) {
    return NextResponse.json({ error: "Parámetros inválidos." }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data: orderNumber, error: orderError } = await admin.rpc("create_order", {
    p_delivery_type: deliveryType,
    p_customer_name: customerName.trim(),
    p_customer_phone: customerPhone,
    p_customer_address: (customerAddress?.trim() || null) as string,
    p_customer_notes: (customerNotes?.trim() || null) as string,
    p_customer_location_url: (customerLocationUrl || null) as string,
    p_payment_method: "culqi",
    p_total: 0,
    p_items: items as PaymentItem[] as unknown as Json,
  });

  if (orderError || typeof orderNumber !== "number") {
    if (orderError && CUSTOMER_ERRORS.includes(orderError.code)) {
      return NextResponse.json({ error: orderError.message }, { status: 400 });
    }
    console.error("Payment order validation error:", orderError);
    return NextResponse.json({ error: "No se pudo validar el pedido." }, { status: 400 });
  }

  const { orderId, amount, valid, error: orderReadError } = await readOrderAmount(
    admin,
    orderNumber,
  );
  if (!valid || !orderId) {
    if (orderId) await cancelPendingOrder(admin, orderId);
    console.error("Payment order total error:", orderReadError);
    return NextResponse.json(
      { error: "No se pudo validar el importe del pedido." },
      { status: 400 },
    );
  }

  if (Object.keys(receipt).length > 0) {
    const { error: receiptError } = await admin.from("orders").update(receipt).eq("id", orderId);
    if (receiptError) {
      await cancelPendingOrder(admin, orderId);
      return NextResponse.json({ error: "No se pudo registrar el comprobante." }, { status: 500 });
    }
  }

  const charge = await chargeCulqi({
    amount,
    email,
    token,
    description: "Pedido Pollería Corrales",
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

  return NextResponse.json({ chargeId: charge.chargeId, orderNumber, orderId });
}
