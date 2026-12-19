"use client";

import "mapbox-gl/dist/mapbox-gl.css";

import type { Map, Marker } from "mapbox-gl";
import { useEffect, useRef } from "react";

import type { LatLng } from "@/lib/maps";

const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;

/** Mapa con un pin que el cliente arrastra (o toca) hasta su puerta. */
export function LocationPicker({
  point,
  onChange,
}: {
  point: LatLng;
  onChange: (point: LatLng) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const view = useRef<{ map: Map; marker: Marker } | null>(null);
  const latest = useRef({ point, onChange });
  const { lat, lng } = point;

  useEffect(() => {
    latest.current = { point, onChange };
  });

  useEffect(() => {
    if (!TOKEN) return;
    let cancelled = false;
    void import("mapbox-gl").then(({ default: mapboxgl }) => {
      if (cancelled || !el.current) return;
      const { point: start } = latest.current;
      const map = new mapboxgl.Map({
        accessToken: TOKEN,
        container: el.current,
        style: "mapbox://styles/mapbox/streets-v12",
        center: [start.lng, start.lat],
        zoom: 17,
      });
      map.addControl(new mapboxgl.NavigationControl({ showCompass: false }));
      const marker = new mapboxgl.Marker({ draggable: true, color: "#c8102e" })
        .setLngLat([start.lng, start.lat])
        .addTo(map);
      const report = () => {
        const { lat, lng } = marker.getLngLat();
        latest.current.onChange({ lat, lng });
      };
      marker.on("dragend", report);
      map.on("click", (e) => {
        marker.setLngLat(e.lngLat);
        report();
      });
      view.current = { map, marker };
    });
    return () => {
      cancelled = true;
      view.current?.map.remove();
      view.current = null;
    };
  }, []);

  useEffect(() => {
    view.current?.marker.setLngLat([lng, lat]);
    view.current?.map.easeTo({ center: [lng, lat] });
  }, [lat, lng]);

  if (!TOKEN) return null;

  return (
    <div className="space-y-1.5">
      <p className="text-on-surface text-sm font-bold">
        Confirma tu puerta: arrastra el pin o toca el mapa.
      </p>
      <div ref={el} className="h-64 w-full overflow-hidden rounded-2xl" />
    </div>
  );
}
