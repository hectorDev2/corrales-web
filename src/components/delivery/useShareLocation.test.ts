import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const { upsert } = vi.hoisted(() => ({ upsert: vi.fn(async () => ({ error: null })) }));
vi.mock("@/lib/supabase", () => ({ supabase: { from: () => ({ upsert }) } }));

import { useShareLocation } from "./useShareLocation";

let onPosition: (p: unknown) => void;
let onError: () => void;

beforeEach(() => {
  vi.useFakeTimers();
  upsert.mockClear();
  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: {
      watchPosition: (ok: typeof onPosition, fail: typeof onError) => {
        onPosition = ok;
        onError = fail;
        return 1;
      },
      clearWatch: vi.fn(),
    },
  });
});
afterEach(() => vi.useRealTimers());

it("sigue enviando la posición cada minuto si el repartidor está detenido", async () => {
  renderHook(() => useShareLocation(["order-1"]));
  await act(async () => onPosition({ coords: { latitude: -13.52, longitude: -71.97 } }));
  expect(upsert).toHaveBeenCalledTimes(1);
  await act(() => vi.advanceTimersByTimeAsync(180_000));
  expect(upsert).toHaveBeenCalledTimes(4);

  await act(async () => onError());
  await act(() => vi.advanceTimersByTimeAsync(180_000));
  expect(upsert).toHaveBeenCalledTimes(4);
});
