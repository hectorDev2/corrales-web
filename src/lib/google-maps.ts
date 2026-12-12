/**
 * Carga única de Google Maps JavaScript API (script asíncrono + importLibrary).
 * Requiere NEXT_PUBLIC_GOOGLE_MAPS_API_KEY con Maps JavaScript API, Places API (New)
 * y Geocoding API activadas, y restringida por dominio en Google Cloud.
 */
export const GOOGLE_MAPS_KEY =
  typeof window !== "undefined" ? process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY : undefined;

let loading: Promise<void> | null = null;

export function loadGoogleMaps(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("Solo en el navegador"));
  if (!GOOGLE_MAPS_KEY) return Promise.reject(new Error("Falta NEXT_PUBLIC_GOOGLE_MAPS_API_KEY"));
  if (window.google?.maps && "importLibrary" in window.google.maps) return Promise.resolve();
  if (loading) return loading;

  loading = new Promise<void>((resolve, reject) => {
    // Google llama a este callback cuando la API está lista (onload llega antes de tiempo).
    const callbackName = "__googleMapsReady";
    (window as unknown as Record<string, () => void>)[callbackName] = () => resolve();

    const script = document.createElement("script");
    const params = new URLSearchParams({
      key: GOOGLE_MAPS_KEY,
      v: "weekly",
      loading: "async",
      language: "es",
      region: "PE",
      callback: callbackName,
    });
    script.src = `https://maps.googleapis.com/maps/api/js?${params.toString()}`;
    script.async = true;
    script.onerror = () => {
      loading = null;
      reject(new Error("No se pudo cargar Google Maps"));
    };
    document.head.appendChild(script);
  });
  return loading;
}

export async function importMaps() {
  await loadGoogleMaps();
  return google.maps.importLibrary("maps") as Promise<google.maps.MapsLibrary>;
}

export async function importMarker() {
  await loadGoogleMaps();
  return google.maps.importLibrary("marker") as Promise<google.maps.MarkerLibrary>;
}

export async function importPlaces() {
  await loadGoogleMaps();
  return google.maps.importLibrary("places") as Promise<google.maps.PlacesLibrary>;
}

export async function importGeocoding() {
  await loadGoogleMaps();
  return google.maps.importLibrary("geocoding") as Promise<google.maps.GeocodingLibrary>;
}
