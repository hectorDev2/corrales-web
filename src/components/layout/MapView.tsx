"use client";

import { useEffect, useRef } from "react";

import { GOOGLE_MAPS_KEY, importMaps, importMarker } from "@/lib/google-maps";

interface MapViewProps {
  lat?: number | null;
  lng?: number | null;
  onChange?: (lat: number, lng: number) => void;
}

/** Vista amplia para orientar al usuario antes de que elija una dirección. */
export const CUSCO_CITY_VIEW = {
  lat: -13.53195,
  lng: -71.96746,
  zoom: 12,
} as const;

export function resolveMapView(lat?: number | null, lng?: number | null) {
  const hasLocation =
    typeof lat === "number" &&
    Number.isFinite(lat) &&
    typeof lng === "number" &&
    Number.isFinite(lng);

  return hasLocation
    ? { center: [lng, lat] as [number, number], zoom: 15, hasLocation }
    : {
        center: [CUSCO_CITY_VIEW.lng, CUSCO_CITY_VIEW.lat] as [number, number],
        zoom: CUSCO_CITY_VIEW.zoom,
        hasLocation,
      };
}

const PIN_SVG = `<svg display="block" height="41px" width="27px" viewBox="0 0 27 41" style="pointer-events:none"><path fill="#e4002b" d="M27,13.5C27,19.07 20.25,27 14.75,34.5C14.02,35.5 12.98,35.5 12.25,34.5C6.75,27 0,19.22 0,13.5C0,6.04 6.04,0 13.5,0C20.96,0 27,6.04 27,13.5Z"/><path opacity="0.25" d="M13.5,0C6.04,0 0,6.04 0,13.5C0,19.22 6.75,27 12.25,34.5C13,35.52 14.02,35.5 14.75,34.5C20.25,27 27,19.07 27,13.5C27,6.04 20.96,0 13.5,0ZM13.5,1C20.42,1 26,6.58 26,13.5C26,15.9 24.5,19.18 22.22,22.74C19.95,26.3 16.71,30.14 13.94,33.91C13.74,34.18 13.61,34.32 13.5,34.44C13.39,34.32 13.26,34.18 13.06,33.91C10.28,30.13 7.41,26.31 5.02,22.77C2.62,19.23 1,15.95 1,13.5C1,6.58 6.58,1 13.5,1Z"/><circle fill="white" cx="13.5" cy="13.5" r="5.5"/></svg>`;

// Los marcadores avanzados exigen un Map ID. DEMO_MAP_ID sirve para empezar;
// crea uno propio en Google Cloud (Map Management) y ponlo en NEXT_PUBLIC_GOOGLE_MAP_ID.
const MAP_ID = process.env.NEXT_PUBLIC_GOOGLE_MAP_ID || "DEMO_MAP_ID";

function createPin(): HTMLElement {
  const el = document.createElement("div");
  el.innerHTML = PIN_SVG;
  return el;
}

export function MapView({ lat, lng, onChange }: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const markerRef = useRef<google.maps.marker.AdvancedMarkerElement | null>(null);
  const markerLibRef = useRef<google.maps.MarkerLibrary | null>(null);
  const onChangeRef = useRef(onChange);
  const locationRef = useRef({ lat, lng });

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    locationRef.current = { lat, lng };
  }, [lat, lng]);

  const enabled = Boolean(GOOGLE_MAPS_KEY);

  useEffect(() => {
    if (!enabled || !containerRef.current) return;
    let cancelled = false;
    let clickListener: google.maps.MapsEventListener | null = null;

    (async () => {
      const [{ Map }, markerLib] = await Promise.all([importMaps(), importMarker()]);
      if (cancelled || !containerRef.current) return;

      const { center, zoom, hasLocation } = resolveMapView(
        locationRef.current.lat,
        locationRef.current.lng,
      );
      const map = new Map(containerRef.current, {
        center: { lat: center[1], lng: center[0] },
        zoom,
        mapId: MAP_ID,
        disableDefaultUI: true,
        zoomControl: true,
        gestureHandling: "cooperative",
        clickableIcons: false,
      });
      markerLibRef.current = markerLib;
      mapRef.current = map;

      if (hasLocation) {
        markerRef.current = new markerLib.AdvancedMarkerElement({
          map,
          position: { lat: center[1], lng: center[0] },
          content: createPin(),
        });
      }

      clickListener = map.addListener("click", (e: google.maps.MapMouseEvent) => {
        if (e.latLng) onChangeRef.current?.(e.latLng.lat(), e.latLng.lng());
      });
    })().catch((err) => console.error("[MapView]", err));

    return () => {
      cancelled = true;
      clickListener?.remove();
      if (markerRef.current) markerRef.current.map = null;
      markerRef.current = null;
      mapRef.current = null;
    };
  }, [enabled]);

  useEffect(() => {
    const map = mapRef.current;
    const markerLib = markerLibRef.current;
    if (!map || !markerLib) return;

    const { center, hasLocation } = resolveMapView(lat, lng);
    const position = { lat: center[1], lng: center[0] };

    if (hasLocation) {
      if (markerRef.current) {
        markerRef.current.position = position;
      } else {
        markerRef.current = new markerLib.AdvancedMarkerElement({
          map,
          position,
          content: createPin(),
        });
      }
      map.panTo(position);
      map.setZoom(15);
    } else {
      if (markerRef.current) {
        markerRef.current.map = null;
        markerRef.current = null;
      }
      map.panTo(position);
      map.setZoom(CUSCO_CITY_VIEW.zoom);
    }
  }, [lat, lng]);

  if (!enabled) return null;

  return <div ref={containerRef} className="h-[180px] w-full overflow-hidden rounded-xl" />;
}
