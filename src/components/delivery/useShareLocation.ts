import { useEffect, useState } from "react";

import { openDriverChannels } from "@/lib/live-driver";
import type { LatLng } from "@/lib/maps";
import { supabase } from "@/lib/supabase";

const MIN_INTERVAL_MS = 4_000;
// Aviso directo a cliente y admin; no pasa por la base.
const LIVE_INTERVAL_MS = 1_000;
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
    const live = openDriverChannels(key.split(","));
    let lastSent = 0;
    let latest: LatLng | null = null;
    let sent: LatLng | null = null;
    async function send() {
      if (!latest) return;
      const point = latest;
      const wait = point === sent ? KEEP_ALIVE_MS : MIN_INTERVAL_MS;
      if (Date.now() - lastSent < wait) return;
      lastSent = Date.now();
      sent = point;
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
        setPosition(latest);
        void send();
      },
      () => {
        // Sin señal no se repite una posición que ya no es confiable.
        latest = null;
        setError("Activa el permiso de ubicación para que el cliente vea tu recorrido.");
      },
      { enableHighAccuracy: true, maximumAge: 5_000 },
    );
    // Envía también la última posición recibida entre dos envíos: si no, se perdería al frenar.
    const timer = setInterval(() => {
      if (latest) live.send(latest);
      void send();
    }, LIVE_INTERVAL_MS);
    return () => {
      clearInterval(timer);
      live.close();
      navigator.geolocation.clearWatch(watch);
    };
  }, [key]);

  return key ? { error, position } : { error: null, position: null };
}
