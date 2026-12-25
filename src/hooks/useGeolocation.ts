"use client";

import { useCallback } from "react";

import type { LatLng } from "@/lib/maps";

export function useGeolocation() {
  const requestLocation = useCallback((): Promise<LatLng | null> => {
    return new Promise((resolve) => {
      if (typeof window === "undefined" || !navigator.geolocation) {
        resolve(null);
        return;
      }
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }),
        () => resolve(null),
        { timeout: 10000, enableHighAccuracy: true },
      );
    });
  }, []);

  return { requestLocation };
}
