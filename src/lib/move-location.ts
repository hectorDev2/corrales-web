import { reverseGeocode } from "@/components/checkout/MapboxAutocomplete";
import { useLocationStore } from "@/store/location";

import { distanceMeters, type LatLng } from "./maps";

const STALE_MS = 12 * 60 * 60 * 1000;
const MOVED_METERS = 300;

/**
 * Mueve la ubicación guardada y actualiza la dirección con la calle de ese punto.
 * Devuelve la calle encontrada, o null si no hay o si el punto volvió a cambiar.
 */
export async function moveLocation(
  { lat, lng }: LatLng,
  fallback = useLocationStore.getState().address,
): Promise<string | null> {
  const store = useLocationStore.getState();
  store.setAddress(store.address, lat, lng);
  const street = await reverseGeocode(lat, lng);

  const now = useLocationStore.getState();
  if (now.lat !== lat || now.lng !== lng) return null;
  // En la misma calle se conserva el texto, que puede llevar el número de casa.
  const sameStreet = street !== null && now.address.startsWith(street);
  now.setAddress(sameStreet ? now.address : (street ?? fallback), lat, lng);
  return street;
}

/** Texto para un punto del GPS al que Mapbox no le encuentra calle. */
export const coordsLabel = ({ lat, lng }: LatLng) => `${lat.toFixed(4)}, ${lng.toFixed(4)}`;

/**
 * Si la ubicación es de otro día y el cliente está en otro lugar, la actualiza.
 * No abre el aviso de permiso: solo actúa si ya lo había dado. Devuelve true si cambió.
 */
export async function refreshStaleLocation(
  requestLocation: () => Promise<LatLng | null>,
): Promise<boolean> {
  const { lat, lng, savedAt } = useLocationStore.getState();
  if (lat === null || lng === null || Date.now() - savedAt < STALE_MS) return false;
  const permission = await navigator.permissions
    ?.query({ name: "geolocation" })
    .catch(() => null);
  if (permission?.state !== "granted") return false;

  const here = await requestLocation();
  // Si el cliente eligió otra dirección mientras tanto, manda la suya.
  if (!here || useLocationStore.getState().savedAt !== savedAt) return false;
  if (distanceMeters({ lat, lng }, here) < MOVED_METERS) return false;
  await moveLocation(here, coordsLabel(here));
  return true;
}
