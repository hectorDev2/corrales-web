import { describe, expect, it } from "vitest";

import { coordsFromUrl } from "./maps";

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
