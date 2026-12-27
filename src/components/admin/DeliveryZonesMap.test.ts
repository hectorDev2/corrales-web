import { expect, it } from "vitest";

import { insertPoint } from "./DeliveryZonesMap";

it("agrega el punto en el borde más cercano, también en el que cierra la zona", () => {
  const p = (lng: number, lat: number) => ({ lng, lat });
  const square = [p(0, 0), p(1, 0), p(1, 1), p(0, 1)];
  expect(insertPoint(square, p(1.1, 0.5))[2]).toEqual(p(1.1, 0.5));
  expect(insertPoint(square, p(-0.1, 0.5))[4]).toEqual(p(-0.1, 0.5));
});
