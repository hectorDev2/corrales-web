import type { AdminOrder } from "@/types/admin";

/**
 * Canal de venta del panel de administración:
 * - "ventas": lo que se entrega en el local (pedido de mesa por QR y recojo en tienda).
 * - "delivery": lo que sale con repartidor.
 */
export type SalesChannel = "ventas" | "delivery";

type OrderLike = Pick<AdminOrder, "delivery_type" | "table_label">;

export const CHANNELS: { value: SalesChannel; label: string; hint: string; icon: string }[] = [
  { value: "ventas", label: "Ventas", hint: "Compras en el local", icon: "storefront" },
  { value: "delivery", label: "Delivery", hint: "Pedidos con repartidor", icon: "delivery_dining" },
];

export function orderChannel(order: OrderLike): SalesChannel {
  return order.delivery_type === "delivery" ? "delivery" : "ventas";
}

/** Etiqueta de origen que acompaña a cada pedido, p. ej. «Mesa 4 · QR». */
export function orderOrigin(order: OrderLike): string {
  switch (order.delivery_type) {
    case "dine_in":
      return `Mesa ${order.table_label ?? "?"} · QR`;
    case "pickup":
      return "Recojo · Web";
    default:
      return "Delivery · Web";
  }
}

export function countByChannel(orders: OrderLike[]): Record<SalesChannel, number> {
  const counts: Record<SalesChannel, number> = { ventas: 0, delivery: 0 };
  for (const o of orders) counts[orderChannel(o)] += 1;
  return counts;
}
