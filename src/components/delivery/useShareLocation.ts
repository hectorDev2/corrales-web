import { useEffect, useState } from "react";

import type { LatLng } from "@/lib/maps";
import { supabase } from "@/lib/supabase";

const MIN_INTERVAL_MS = 10_000;
// Detenido, el celular no avisa posiciones nuevas y a los 5 min el cliente dejaría de verlo.
const KEEP_ALIVE_MS = 60_000;

/** Comparte la posición del repartidor mientras tenga pedidos en camino y la página abierta. */
export function useShareLocation(orderIds: string[]) {
  const [error, setError] = useState<string | null>(null);
  const [position, setPosition] = useState<LatLng | null>(null);
  const key = orderIds.join(",");

  useEffect(() => {
    if (!key) return;
    if (!navigator.geolocation) {
      setTimeout(() => setError("Este celular no permite compartir ubicación."), 0);
      return;
    }
    let lastSent = 0;
    let latest: LatLng | null = null;
    async function send(point: LatLng) {
      if (Date.now() - lastSent < MIN_INTERVAL_MS) return;
      lastSent = Date.now();
      setPosition(point);
      const { error: saveError } = await supabase.from("delivery_locations").upsert(
        key.split(",").map((order_id) => ({
          order_id,
          ...point,
          updated_at: new Date().toISOString(),
        })),
      );
      setError(saveError ? "No se pudo enviar tu ubicación." : null);
    }
    const watch = navigator.geolocation.watchPosition(
      ({ coords }) => {
        latest = { lat: coords.latitude, lng: coords.longitude };
        void send(latest);
      },
      () => {
        // Sin señal no se repite una posición que ya no es confiable.
        latest = null;
        setError("Activa el permiso de ubicación para que el cliente vea tu recorrido.");
      },
      { enableHighAccuracy: true, maximumAge: 5_000 },
    );
    const keepAlive = setInterval(() => {
      if (latest) void send(latest);
    }, KEEP_ALIVE_MS);
    return () => {
      clearInterval(keepAlive);
      navigator.geolocation.clearWatch(watch);
    };
  }, [key]);

  return key ? { error, position } : { error: null, position: null };
}
