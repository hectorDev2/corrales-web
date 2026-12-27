import { describe, expect, it } from "vitest";

import { coordsFromUrl, remainingRoute } from "./maps";

describe("coordsFromUrl", () => {
  it("reads the coordinates saved with the order", () => {
    expect(coordsFromUrl("https://www.openstreetmap.org/?mlat=-13.5&mlon=-71.97")).toEqual({
      lat: -13.5,
      lng: -71.97,
    });
    expect(coordsFromUrl(null)).toBeNull();
    expect(coordsFromUrl("https://example.com")).toBeNull();
  });
});

describe("remainingRoute", () => {
  const route = [
    { lat: 0, lng: 0 },
    { lat: 0, lng: 0.01 },
    { lat: 0.01, lng: 0.01 },
  ];

  it("drops the part already travelled", () => {
    const { path, off } = remainingRoute(route, { lat: 0, lng: 0.005 });
    expect(off).toBeLessThan(1);
    expect(path[0]).toEqual({ lat: 0, lng: 0.005 });
    expect(path.slice(2)).toEqual(route.slice(1));
  });

  it("measures how far the driver strayed", () => {
    expect(remainingRoute(route, { lat: -0.001, lng: 0.005 }).off).toBeCloseTo(111, 0);
  });
});
