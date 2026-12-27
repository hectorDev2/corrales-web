import type { LatLng } from "@/lib/maps";
import { supabase } from "@/lib/supabase";

export interface DeliveryZone {
  id: string;
  name: string;
  fee: number;
  area: LatLng[];
}

/** Zona en edición; sin id todavía no existe en la base. */
export type ZoneDraft = Omit<DeliveryZone, "id"> & { id: string | null };

/** Postgres escribe un polígono como `((lng,lat),(lng,lat),...)`. */
export function parseArea(text: string): LatLng[] {
  const points = JSON.parse(text.replaceAll("(", "[").replaceAll(")", "]")) as [number, number][];
  return points.map(([lng, lat]) => ({ lat, lng }));
}

export const formatArea = (area: LatLng[]) =>
  `(${area.map(({ lat, lng }) => `(${lng},${lat})`).join(",")})`;

export async function getDeliveryZones(): Promise<DeliveryZone[]> {
  const { data, error } = await supabase
    .from("delivery_zones")
    .select("id, name, fee, area")
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data.map((zone) => ({ ...zone, area: parseArea(zone.area) }));
}

export async function saveDeliveryZone({ id, name, fee, area }: ZoneDraft): Promise<void> {
  const row = { name: name.trim(), fee, area: formatArea(area) };
  const { error } = id
    ? await supabase.from("delivery_zones").update(row).eq("id", id).select("id").single()
    : await supabase.from("delivery_zones").insert(row);
  if (error) throw error;
}

export async function deleteDeliveryZone(id: string): Promise<void> {
  const { error } = await supabase.from("delivery_zones").delete().eq("id", id);
  if (error) throw error;
}
