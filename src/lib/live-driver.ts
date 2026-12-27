import { useEffect, useState } from "react";

import type { LatLng } from "@/lib/maps";
import { supabase } from "@/lib/supabase";

const EVENT = "position";
// Sin avisos en este tiempo se vuelve a la posición guardada en la base.
const SILENCE_MS = 15_000;

// El UUID del pedido es la clave del canal, igual que en /api/pedido.
const channelName = (orderId: string) => `moto:${orderId}`;

export function parsePosition(payload: unknown): LatLng | null {
  const { lat, lng } = (payload ?? {}) as Partial<LatLng>;
  const valid =
    Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat!) <= 90 && Math.abs(lng!) <= 180;
  return valid ? { lat: lat!, lng: lng! } : null;
}

/** Lado del repartidor: abre un canal por pedido y avisa cada posición. */
export function openDriverChannels(orderIds: string[]) {
  const channels = orderIds.map((id) => supabase.channel(channelName(id)).subscribe());
  return {
    send(point: LatLng) {
      for (const channel of channels) {
        if (channel.state !== "joined") continue;
        void channel.send({ type: "broadcast", event: EVENT, payload: point });
      }
    },
    close() {
      for (const channel of channels) void supabase.removeChannel(channel);
    },
  };
}

/** Posición en vivo de la moto; null si no está activo o no llegan avisos. */
export function useLiveDriver(orderId: string, active: boolean): LatLng | null {
  const [position, setPosition] = useState<LatLng | null>(null);

  useEffect(() => {
    if (!active) return;
    let silence: ReturnType<typeof setTimeout>;
    const channel = supabase
      .channel(channelName(orderId))
      .on("broadcast", { event: EVENT }, ({ payload }) => {
        const point = parsePosition(payload);
        if (!point) return;
        setPosition(point);
        clearTimeout(silence);
        silence = setTimeout(() => setPosition(null), SILENCE_MS);
      })
      .subscribe();
    return () => {
      clearTimeout(silence);
      void supabase.removeChannel(channel);
    };
  }, [orderId, active]);

  return active ? position : null;
}
