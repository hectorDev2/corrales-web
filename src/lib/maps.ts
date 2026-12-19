export interface LatLng {
  lat: number;
  lng: number;
}

/** Coordenadas del enlace guardado en el pedido (`...?mlat=..&mlon=..`). */
export function coordsFromUrl(url: string | null | undefined): LatLng | null {
  const match = url?.match(/[?&]mlat=(-?[\d.]+)&mlon=(-?[\d.]+)/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

export function googleDirectionsUrl(destination: string): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
}
