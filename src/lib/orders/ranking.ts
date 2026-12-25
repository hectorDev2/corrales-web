import type { AdminOrder } from "@/types/admin";

export interface DeliveryRank {
  id: string;
  name: string;
  deliveries: number;
  total: number;
}

/** Entregas de delivery por repartidor, de más a menos. */
export function rankDeliveries(orders: AdminOrder[]): DeliveryRank[] {
  const byRider = new Map<string, DeliveryRank>();
  for (const o of orders) {
    if (o.delivery_type !== "delivery" || o.status !== "entregado" || !o.assigned_to) continue;
    const rank = byRider.get(o.assigned_to) ?? {
      id: o.assigned_to,
      name: o.assigned_profile?.full_name ?? "Sin nombre",
      deliveries: 0,
      total: 0,
    };
    rank.deliveries += 1;
    rank.total += o.total;
    byRider.set(o.assigned_to, rank);
  }
  return [...byRider.values()].sort((a, b) => b.deliveries - a.deliveries || b.total - a.total);
}
