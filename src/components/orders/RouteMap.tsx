"use client";

import "mapbox-gl/dist/mapbox-gl.css";

import type { GeoJSONSource, Map, Marker } from "mapbox-gl";
import { useEffect, useRef, useState } from "react";

import type { LatLng } from "@/lib/maps";

const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;

function emoji(text: string) {
  const el = document.createElement("span");
  el.textContent = text;
  el.style.fontSize = "28px";
  return el;
}

/**
 * Repartidor (🛵) y destino (🏠). Sin `trail` dibuja la ruta sugerida por calles;
 * con `trail` dibuja el recorrido real registrado.
 */
export function RouteMap({
  driver,
  destination,
  trail,
  showDriver = true,
}: {
  driver: LatLng;
  destination: LatLng | null;
  trail?: LatLng[];
  showDriver?: boolean;
}) {
  const el = useRef<HTMLDivElement>(null);
  const view = useRef<{ map: Map; rider: Marker } | null>(null);
  const start = useRef(driver);
  const [ready, setReady] = useState(false);
  const { lat, lng } = driver;
  const toLat = destination?.lat;
  const toLng = destination?.lng;

  useEffect(() => {
    if (!TOKEN) return;
    let cancelled = false;
    void import("mapbox-gl").then(({ default: mapboxgl }) => {
      if (cancelled || !el.current) return;
      const from: [number, number] = [start.current.lng, start.current.lat];
      const map = new mapboxgl.Map({
        accessToken: TOKEN,
        container: el.current,
        style: "mapbox://styles/mapbox/streets-v12",
        center: from,
        zoom: 15,
      });
      const rider = new mapboxgl.Marker({ element: emoji("🛵") }).setLngLat(from).addTo(map);
      if (toLat !== undefined && toLng !== undefined) {
        new mapboxgl.Marker({ element: emoji("🏠") }).setLngLat([toLng, toLat]).addTo(map);
        map.fitBounds(new mapboxgl.LngLatBounds(from, from).extend([toLng, toLat]), {
          padding: 50,
          maxZoom: 16,
          duration: 0,
        });
      }
      map.on("load", () => {
        map.addSource("route", {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
        });
        map.addLayer({
          id: "route",
          type: "line",
          source: "route",
          layout: { "line-cap": "round", "line-join": "round" },
          paint: { "line-color": "#c8102e", "line-width": 5 },
        });
        setReady(true);
      });
      view.current = { map, rider };
    });
    return () => {
      cancelled = true;
      view.current?.map.remove();
      view.current = null;
      setReady(false);
    };
  }, [toLat, toLng]);

  useEffect(() => {
    start.current = { lat, lng };
    const current = view.current;
    if (!ready || !current) return;
    current.rider.setLngLat([lng, lat]);
    current.rider.getElement().style.display = showDriver ? "" : "none";
    if (!current.map.getBounds()?.contains([lng, lat])) current.map.panTo([lng, lat]);
    if (trail) {
      current.map.getSource<GeoJSONSource>("route")?.setData({
        type: "Feature",
        properties: {},
        geometry: { type: "LineString", coordinates: trail.map((p) => [p.lng, p.lat]) },
      });
      return;
    }
    if (toLat === undefined || toLng === undefined) return;

    const abort = new AbortController();
    fetch(
      `https://api.mapbox.com/directions/v5/mapbox/driving/${lng},${lat};${toLng},${toLat}?geometries=geojson&overview=full&access_token=${TOKEN}`,
      { signal: abort.signal },
    )
      .then((res) => res.json())
      .then((data) => {
        const geometry = data.routes?.[0]?.geometry;
        if (geometry) {
          current.map
            .getSource<GeoJSONSource>("route")
            ?.setData({ type: "Feature", properties: {}, geometry });
        }
      })
      // Sin ruta quedan los dos marcadores; se reintenta con la siguiente posición.
      .catch(() => {});
    return () => abort.abort();
  }, [ready, lat, lng, toLat, toLng, trail, showDriver]);

  if (!TOKEN) return null;

  return <div ref={el} className="h-72 w-full overflow-hidden rounded-2xl bg-[#e5e7eb]" />;
}
