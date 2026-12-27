"use client";

import "mapbox-gl/dist/mapbox-gl.css";

import type { GeoJSONSource, Map, Marker } from "mapbox-gl";
import { useEffect, useRef, useState } from "react";

import type { DeliveryZone, ZoneDraft } from "@/lib/api/delivery-zones";
import { distanceMeters, type LatLng } from "@/lib/maps";
import { GEO } from "@/lib/site";

const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
const COLORS = ["#c8102e", "#1d6fb8", "#2e7d32", "#b26a00", "#7b3fa0", "#00796b"];
export const zoneColor = (index: number) => COLORS[index % COLORS.length];

/** En una zona ya cerrada, el punto nuevo entra en el borde más cercano. */
export function insertPoint(area: LatLng[], point: LatLng): LatLng[] {
  const extra = area.map((a, i) => {
    const b = area[(i + 1) % area.length];
    return distanceMeters(a, point) + distanceMeters(point, b) - distanceMeters(a, b);
  });
  return area.toSpliced(extra.indexOf(Math.min(...extra)) + 1, 0, point);
}

function feature(zone: Omit<DeliveryZone, "id">, color: string): GeoJSON.Feature {
  const ring = [...zone.area, ...zone.area.slice(0, 1)].map((p) => [p.lng, p.lat]);
  return {
    type: "Feature",
    properties: { color, label: `${zone.name}\nS/ ${zone.fee.toFixed(2)}` },
    // Con dos puntos todavía es una línea.
    geometry:
      zone.area.length < 3
        ? { type: "LineString", coordinates: ring }
        : { type: "Polygon", coordinates: [ring] },
  };
}

/** Mapa con las zonas; la que se edita se dibuja tocando el mapa y arrastrando sus puntos. */
export function DeliveryZonesMap({
  zones,
  draft,
  onAreaChange,
}: {
  zones: DeliveryZone[];
  draft: ZoneDraft | null;
  onAreaChange: (area: LatLng[]) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const view = useRef<{ map: Map; Marker: typeof Marker } | null>(null);
  const latest = useRef({ zones, draft, onAreaChange });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    latest.current = { zones, draft, onAreaChange };
  });

  useEffect(() => {
    if (!TOKEN) return;
    let cancelled = false;
    void import("mapbox-gl").then(({ default: mapboxgl }) => {
      if (cancelled || !el.current) return;
      const map = new mapboxgl.Map({
        accessToken: TOKEN,
        container: el.current,
        style: "mapbox://styles/mapbox/streets-v12",
        center: [GEO.longitude, GEO.latitude],
        zoom: 13,
      });
      view.current = { map, Marker: mapboxgl.Marker };
      map.addControl(new mapboxgl.NavigationControl({ showCompass: false }));
      new mapboxgl.Marker({ color: "#111111" })
        .setLngLat([GEO.longitude, GEO.latitude])
        .setPopup(new mapboxgl.Popup().setText("Corrales"))
        .addTo(map);

      const bounds = new mapboxgl.LngLatBounds();
      latest.current.zones.forEach((z) => z.area.forEach((p) => bounds.extend([p.lng, p.lat])));
      if (!bounds.isEmpty()) map.fitBounds(bounds, { padding: 40, animate: false });

      map.on("click", ({ lngLat }) => {
        const { draft, onAreaChange } = latest.current;
        if (!draft) return;
        const point = { lat: lngLat.lat, lng: lngLat.lng };
        onAreaChange(
          draft.id && draft.area.length >= 3
            ? insertPoint(draft.area, point)
            : [...draft.area, point],
        );
      });
      map.on("load", () => {
        map.addSource("zones", {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
        });
        map.addLayer({
          id: "zones-fill",
          type: "fill",
          source: "zones",
          filter: ["==", ["geometry-type"], "Polygon"],
          paint: { "fill-color": ["get", "color"], "fill-opacity": 0.2 },
        });
        map.addLayer({
          id: "zones-line",
          type: "line",
          source: "zones",
          paint: { "line-color": ["get", "color"], "line-width": 3 },
        });
        map.addLayer({
          id: "zones-label",
          type: "symbol",
          source: "zones",
          filter: ["==", ["geometry-type"], "Polygon"],
          layout: { "text-field": ["get", "label"], "text-size": 14 },
          paint: { "text-halo-color": "#ffffff", "text-halo-width": 2 },
        });
        setReady(true);
      });
    });
    return () => {
      cancelled = true;
      view.current?.map.remove();
      view.current = null;
      setReady(false);
    };
  }, []);

  useEffect(() => {
    if (!ready || !view.current) return;
    const { map, Marker } = view.current;
    const features = zones.flatMap((zone, i) =>
      zone.id === draft?.id ? [] : [feature(zone, zoneColor(i))],
    );
    const index = zones.findIndex((zone) => zone.id === draft?.id);
    const color = zoneColor(index < 0 ? zones.length : index);
    if (draft && draft.area.length > 1) features.push(feature(draft, color));
    map
      .getSource<GeoJSONSource>("zones")
      ?.setData({ type: "FeatureCollection", features });

    const markers = (draft?.area ?? []).map((point, i, area) => {
      const handle = document.createElement("button");
      handle.type = "button";
      // Si no lo tiene, Mapbox le pone role="img".
      handle.setAttribute("role", "button");
      handle.ariaLabel = `Quitar punto ${i + 1}`;
      handle.title = "Arrastra para mover, toca para quitar";
      handle.style.cssText = `width:24px;height:24px;border-radius:50%;border:4px solid ${color};background:#fff;cursor:grab`;
      handle.addEventListener("click", (e) => {
        // Sin esto el mapa también recibe el toque y agrega un punto.
        e.stopPropagation();
        latest.current.onAreaChange(area.toSpliced(i, 1));
      });
      const marker = new Marker({ element: handle, draggable: true })
        .setLngLat([point.lng, point.lat])
        .addTo(map);
      marker.on("dragend", () => {
        const { lat, lng } = marker.getLngLat();
        latest.current.onAreaChange(area.with(i, { lat, lng }));
      });
      return marker;
    });
    return () => markers.forEach((marker) => marker.remove());
  }, [ready, zones, draft]);

  if (!TOKEN) return <p className="text-error text-sm">Falta configurar el mapa (Mapbox).</p>;
  return <div ref={el} className="h-[55dvh] w-full overflow-hidden rounded-3xl lg:h-[70dvh]" />;
}
