import { useEffect } from "react";
import { create } from "zustand";

import { supabase } from "@/lib/supabase";

/** Motivo por el que ahora no se aceptan pedidos web; null si se aceptan. */
export const useStoreStatus = create<{ closedReason: string | null }>()(() => ({
  closedReason: null,
}));

export async function refreshStoreStatus(): Promise<string | null> {
  const { data, error } = await supabase.rpc("web_orders_closed_reason");
  // Si no se pudo consultar se conserva lo último: la base vuelve a revisarlo al crear el pedido.
  if (!error) useStoreStatus.setState({ closedReason: data });
  return useStoreStatus.getState().closedReason;
}

/** Mantiene el estado al día. Se monta una sola vez, en el aviso superior del sitio. */
export function useWatchStoreStatus() {
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") void refreshStoreStatus();
    };
    refresh();
    const timer = setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
}
