import type { createSupabaseAdminClient } from "@/lib/supabase-admin";

type AdminClient = ReturnType<typeof createSupabaseAdminClient>;

/**
 * Códigos con que la base rechaza un pedido por una razón que el cliente debe leer:
 * ubicación sin delivery (DZ001) y tienda cerrada, en pausa o al tope (DZ002).
 */
export const CUSTOMER_ERRORS = ["DZ001", "DZ002"];

export interface PaymentItem {
  product_id: string;
  variant_id: string;
  quantity: number;
  selected_options?: Array<{ option_id: string; quantity: number }>;
}

/** Marca como cancelado un pedido cuyo cobro no se completó. */
export async function cancelPendingOrder(admin: AdminClient, orderId: string) {
  const { error } = await admin.from("orders").update({ status: "cancelado" }).eq("id", orderId);
  if (error) console.error("Could not cancel pending payment order:", error);
}

/** Lee el total calculado por la base y lo devuelve en céntimos. */
export async function readOrderAmount(admin: AdminClient, orderNumber: number) {
  const { data: order, error } = await admin
    .from("orders")
    .select("id, total")
    .eq("order_number", orderNumber)
    .single();

  const amount = Math.round(Number(order?.total) * 100);
  const valid = !error && !!order && Number.isSafeInteger(amount) && amount > 0;
  return { orderId: order?.id ?? null, amount, valid, error };
}

export type ChargeResult =
  | { status: "ok"; chargeId: string }
  | { status: "rejected"; message: string }
  | { status: "unreachable" };

/** Cobra con Culqi el importe indicado (en céntimos). */
export async function chargeCulqi(params: {
  amount: number;
  email: string;
  token: string;
  description: string;
}): Promise<ChargeResult> {
  // Modo prueba: sin llave privada, los tokens del simulador (sim_…) se "cobran"
  // como lo haría Culqi. Con la llave configurada, o en producción, esos tokens no valen.
  if (
    process.env.NODE_ENV !== "production" &&
    !process.env.CULQI_PRIVATE_KEY &&
    params.token.startsWith("sim_")
  ) {
    return simulateCharge(params.token);
  }

  let res: Response;
  try {
    res = await fetch("https://api.culqi.com/v2/charges", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.CULQI_PRIVATE_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: params.amount,
        currency_code: "PEN",
        email: params.email,
        source_id: params.token,
        description: params.description,
        capture: true,
      }),
    });
  } catch (error) {
    console.error("Payment provider request failed:", error);
    return { status: "unreachable" };
  }

  const data = await res.json();
  if (!res.ok)
    return { status: "rejected", message: data.user_message ?? "El pago fue rechazado." };
  return { status: "ok", chargeId: data.id };
}

function simulateCharge(token: string): ChargeResult {
  if (token.startsWith("sim_rejected_")) {
    return {
      status: "rejected",
      message: "Tu tarjeta no tiene fondos suficientes. (Simulación de Culqi)",
    };
  }
  return { status: "ok", chargeId: `chr_sim_${token.slice(-10)}` };
}

export function isValidPaymentItems(items: unknown): items is PaymentItem[] {
  return Array.isArray(items) && items.length > 0;
}
