import { NextRequest, NextResponse } from "next/server";

import { coordsFromUrl } from "@/lib/maps";
import {
  cancelPendingOrder,
  CUSTOMER_ERRORS,
  isValidPaymentItems,
  readOrderAmount,
} from "@/lib/payment/culqi-server";
import { receiptColumns } from "@/lib/receipt";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { awaitsWallet, WALLET_QR } from "@/lib/wallet";
import type { Json } from "@/types/database.types";

const LOCATION_MAX_AGE_MS = 5 * 60 * 1000;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Estado público de un pedido web. El id (UUID) es la clave. Solo mientras va en camino
 * devuelve dónde están el repartidor y el destino.
 */
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id") ?? "";
  if (!UUID.test(id)) {
    return NextResponse.json({ error: "Parámetros inválidos." }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("orders")
    .select(
      "order_number, status, delivery_type, created_at, total, customer_location_url, payment_method, paid_at, order_items ( product_name, variant_label, quantity )",
    )
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error("Order status error:", error);
    return NextResponse.json({ error: "No se pudo consultar el pedido." }, { status: 500 });
  }
  if (!data) return NextResponse.json({ error: "Pedido no encontrado." }, { status: 404 });

  const { order_items, customer_location_url, payment_method, paid_at, ...order } = data;

  let driver = null;
  if (order.status === "en_camino") {
    const { data: location } = await admin
      .from("delivery_locations")
      .select("lat, lng, updated_at")
      .eq("order_id", id)
      .maybeSingle();
    if (location && Date.now() - Date.parse(location.updated_at) < LOCATION_MAX_AGE_MS) {
      driver = { lat: location.lat, lng: location.lng };
    }
  }
  let wallet = null;
  if (awaitsWallet({ payment_method, paid_at, status: order.status })) {
    const [{ data: payments, error: paymentsError }, { data: row }] = await Promise.all([
      admin.from("wallet_payments").select("amount_cents").eq("order_id", id),
      admin.from("orders").select("wallet_payer, wallet_cents").eq("id", id).maybeSingle(),
    ]);
    if (paymentsError) {
      console.error("Wallet payments error:", paymentsError);
      return NextResponse.json({ error: "No se pudo consultar el pago." }, { status: 500 });
    }
    wallet = {
      totalCents: row?.wallet_cents ?? Math.round(Number(order.total) * 100),
      paidCents: payments.reduce((sum, p) => sum + p.amount_cents, 0),
      payer: row?.wallet_payer ?? null,
    };
  }
  let deliveryCode: string | null = null;
  if (order.delivery_type === "delivery" && !["entregado", "cancelado"].includes(order.status)) {
    const { data: row } = await admin
      .from("delivery_codes")
      .select("code")
      .eq("order_id", id)
      .maybeSingle();
    deliveryCode = row?.code ?? null;
  }

  return NextResponse.json(
    {
      order: {
        ...order,
        total: Number(order.total),
        driver,
        deliveryCode,
        wallet,
        destination: driver ? coordsFromUrl(customer_location_url) : null,
        items: (
          (order_items as
            { product_name: string; variant_label: string | null; quantity: number }[] | null) ?? []
        ).map((i) => ({ name: i.product_name, variant: i.variant_label, quantity: i.quantity })),
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

/** El cliente avisa a nombre de quién se paga; la base busca sus pagos y los asigna sola. */
export async function PATCH(req: NextRequest) {
  const { id, payer } = (await req.json()) as Record<string, unknown>;
  const name = typeof payer === "string" ? payer.trim() : "";
  if (typeof id !== "string" || !UUID.test(id) || name.length < 3 || name.length > 80) {
    return NextResponse.json({ error: "Parámetros inválidos." }, { status: 400 });
  }
  const { data, error } = await createSupabaseAdminClient().rpc("add_wallet_payer", {
    p_order_id: id,
    p_name: name,
  });
  if (error) {
    console.error("Wallet payer error:", error);
    return NextResponse.json({ error: "No se pudo guardar." }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Ese pedido no espera un pago." }, { status: 409 });
  }
  return NextResponse.json({ ok: true });
}

/** Pedido web que se paga al recibirlo o, en la beta, con billetera antes de prepararlo. */
export async function POST(req: NextRequest) {
  const body = (await req.json()) as Record<string, unknown>;
  const { deliveryType, customerName, customerPhone, customerAddress, items } = body;
  const byWallet = body.paymentMethod === "yape";
  const receipt = receiptColumns(body);

  if (
    (deliveryType !== "delivery" && deliveryType !== "pickup") ||
    typeof customerName !== "string" ||
    customerName.trim().length < 3 ||
    typeof customerPhone !== "string" ||
    !/^\d{9}$/.test(customerPhone) ||
    (deliveryType === "delivery" &&
      (typeof customerAddress !== "string" || customerAddress.trim().length < 5)) ||
    !isValidPaymentItems(items) ||
    (byWallet && !WALLET_QR) ||
    !receipt
  ) {
    return NextResponse.json({ error: "Parámetros inválidos." }, { status: 400 });
  }

  const text = (v: unknown) => ((typeof v === "string" && v.trim()) || null) as string;
  const admin = createSupabaseAdminClient();
  const { data: orderNumber, error } = await admin.rpc("create_order", {
    p_delivery_type: deliveryType,
    p_customer_name: customerName.trim(),
    p_customer_phone: customerPhone,
    p_customer_address: text(customerAddress),
    p_customer_notes: text(body.customerNotes),
    p_customer_location_url: text(body.customerLocationUrl),
    p_payment_method: byWallet ? "yape" : "cash",
    p_total: 0,
    p_items: items as unknown as Json,
  });

  if (error || typeof orderNumber !== "number") {
    if (error && CUSTOMER_ERRORS.includes(error.code)) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("Web order error:", error?.code, error?.message);
    return NextResponse.json({ error: "No se pudo validar el pedido." }, { status: 400 });
  }

  const { orderId } = await readOrderAmount(admin, orderNumber);
  if (orderId && Object.keys(receipt).length > 0) {
    const { error: updateError } = await admin.from("orders").update(receipt).eq("id", orderId);
    if (updateError) {
      await cancelPendingOrder(admin, orderId);
      return NextResponse.json({ error: "No se pudo registrar el comprobante." }, { status: 500 });
    }
  }

  return NextResponse.json({ orderNumber, orderId });
}
