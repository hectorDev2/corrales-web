import type { AdminOrder } from "@/types/admin";

/**
 * Canal de venta del panel de administración:
 * - "mesa": pedidos de mesa por QR.
 * - "llevar": recojo en tienda.
 * - "delivery": lo que sale con repartidor.
 */
export type SalesChannel = "mesa" | "llevar" | "delivery";

type OrderLike = Pick<AdminOrder, "delivery_type" | "table_label">;

export const CHANNELS: { value: SalesChannel; label: string; hint: string; icon: string }[] = [
  { value: "mesa", label: "En mesa", hint: "Pedidos del local", icon: "table_restaurant" },
  { value: "llevar", label: "Para llevar", hint: "Recojo en tienda", icon: "shopping_bag" },
  { value: "delivery", label: "Delivery", hint: "Pedidos con repartidor", icon: "delivery_dining" },
];

export function orderChannel(order: OrderLike): SalesChannel {
  if (order.delivery_type === "delivery") return "delivery";
  return order.delivery_type === "pickup" ? "llevar" : "mesa";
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
  const counts: Record<SalesChannel, number> = { mesa: 0, llevar: 0, delivery: 0 };
  for (const o of orders) counts[orderChannel(o)] += 1;
  return counts;
}
