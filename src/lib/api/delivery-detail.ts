import type { LatLng } from "@/lib/maps";
import { supabase } from "@/lib/supabase";

export async function getDeliveryDetail(id: string) {
  // «*» incluye las horas de salida y entrega cuando la migración ya está aplicada.
  const { data: order, error } = await supabase
    .from("orders")
    .select(
      "*, profiles!orders_assigned_to_fkey ( full_name, phone ), order_items ( id, product_name, variant_label, quantity )",
    )
    .eq("id", id)
    .eq("delivery_type", "delivery")
    .maybeSingle();
  if (error) throw error;
  if (!order) return null;

  // Sin la tabla (migración pendiente) simplemente no hay recorrido.
  const { data: points } = await supabase
    .from("delivery_route_points")
    .select("lat, lng")
    .eq("order_id", id)
    .order("recorded_at", { ascending: false })
    // Los más recientes: con los primeros, la moto se congelaría en una entrega larga.
    .limit(1000);

  return {
    ...order,
    rider: order.profiles as { full_name: string; phone: string | null } | null,
    items: order.order_items as { id: string; product_name: string; variant_label: string | null; quantity: number }[],
    trail: (points ?? []).reverse() as LatLng[],
  };
}

export type DeliveryDetail = NonNullable<Awaited<ReturnType<typeof getDeliveryDetail>>>;
