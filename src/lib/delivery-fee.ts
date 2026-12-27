import { useEffect } from "react";

import { supabase } from "@/lib/supabase";
import { useCartStore } from "@/store/cart";
import { useLocationStore } from "@/store/location";

/**
 * Pide a la base el precio del delivery para la ubicación elegida y lo deja en el carrito.
 * Devuelve el motivo si no hay precio, o null si todo está bien.
 */
export async function refreshDeliveryFee(): Promise<string | null> {
  const { lat, lng, deliveryType } = useLocationStore.getState();
  if (deliveryType === "pickup") {
    useCartStore.setState({ deliveryCost: 0, deliveryProblem: null });
    return null;
  }
  const { data, error } = await supabase.rpc("delivery_fee", { p_lat: lat, p_lng: lng });

  // Si el cliente cambió algo mientras tanto, esta respuesta ya no sirve.
  const now = useLocationStore.getState();
  if (now.lat !== lat || now.lng !== lng || now.deliveryType !== deliveryType) {
    return refreshDeliveryFee();
  }

  let problem: string | null = null;
  if (error) {
    problem = "No pudimos calcular el delivery. Revisa tu conexión e intenta de nuevo.";
  } else if (data === null) {
    problem =
      lat === null || lng === null
        ? "Marca tu ubicación para calcular el delivery."
        : "Aún no llegamos a esa ubicación. Elige otra o recoge en tienda.";
  }
  useCartStore.setState({ deliveryCost: problem ? null : data, deliveryProblem: problem });
  return problem;
}

/** Mantiene el precio al día con la ubicación mientras `active`. */
export function useDeliveryFee(active: boolean) {
  const { lat, lng, deliveryType } = useLocationStore();
  useEffect(() => {
    if (!active) return;
    useCartStore.setState({ deliveryCost: null, deliveryProblem: null });
    void refreshDeliveryFee();
  }, [active, lat, lng, deliveryType]);
}
