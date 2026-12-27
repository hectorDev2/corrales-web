import { supabase } from "@/lib/supabase";

export interface StoreSettings {
  paused: boolean;
  /** null = sin tope. */
  max_orders_per_hour: number | null;
  /** Hora local «HH:MM». */
  opens_at: string;
  closes_at: string;
}

export async function getStoreSettings(): Promise<StoreSettings> {
  const { data, error } = await supabase
    .from("store_settings")
    .select("paused, max_orders_per_hour, opens_at, closes_at")
    .eq("id", 1)
    .single();
  if (error) throw error;
  // Postgres devuelve «11:00:00».
  return { ...data, opens_at: data.opens_at.slice(0, 5), closes_at: data.closes_at.slice(0, 5) };
}

export async function saveStoreSettings(changes: Partial<StoreSettings>): Promise<void> {
  const { error } = await supabase
    .from("store_settings")
    .update(changes)
    .eq("id", 1)
    .select("id")
    .single();
  if (error) throw error;
}

/** Pedidos web de los últimos 60 minutos, los mismos que cuenta el tope. */
export async function countRecentWebOrders(): Promise<number> {
  const { count, error } = await supabase
    .from("orders")
    .select("id", { count: "exact", head: true })
    .in("delivery_type", ["delivery", "pickup"])
    .neq("status", "cancelado")
    .gt("created_at", new Date(Date.now() - 3_600_000).toISOString());
  if (error) throw error;
  return count ?? 0;
}
