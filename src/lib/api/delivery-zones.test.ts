import { expect, it, vi } from "vitest";

vi.mock("@/lib/supabase", () => ({ supabase: {} }));

import { formatArea, parseArea } from "./delivery-zones";

it("lee y escribe el polígono de Postgres sin cruzar latitud y longitud", () => {
  const text = "((-71.98,-13.53),(-71.96,-13.53),(-71.96,-13.51))";
  expect(parseArea(text)[0]).toEqual({ lat: -13.53, lng: -71.98 });
  expect(formatArea(parseArea(text))).toBe(text);
});
