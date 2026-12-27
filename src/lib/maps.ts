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

/** Distancia aproximada en metros; suficiente dentro de una ciudad. */
export function distanceMeters(a: LatLng, b: LatLng): number {
  const rad = Math.PI / 180;
  const x = (b.lng - a.lng) * rad * Math.cos(((a.lat + b.lat) / 2) * rad);
  return Math.hypot(x, (b.lat - a.lat) * rad) * 6_371_000;
}

/** Lo que falta de una ruta desde `point`, y a cuántos metros de ella está. */
export function remainingRoute(route: LatLng[], point: LatLng): { path: LatLng[]; off: number } {
  let best = { path: [point], off: Infinity };
  const scale = Math.cos((point.lat * Math.PI) / 180);
  for (let i = 0; i < route.length - 1; i++) {
    const [a, b] = [route[i], route[i + 1]];
    const [dx, dy] = [(b.lng - a.lng) * scale, b.lat - a.lat];
    const along =
      ((point.lng - a.lng) * scale * dx + (point.lat - a.lat) * dy) / (dx * dx + dy * dy || 1);
    const t = Math.min(1, Math.max(0, along));
    const near = { lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t };
    const off = distanceMeters(point, near);
    if (off < best.off) best = { path: [point, near, ...route.slice(i + 1)], off };
  }
  return best;
}
