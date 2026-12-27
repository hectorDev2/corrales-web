import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const { upsert } = vi.hoisted(() => ({ upsert: vi.fn(async (_rows: unknown) => ({ error: null })) }));
vi.mock("@/lib/supabase", () => ({ supabase: { from: () => ({ upsert }) } }));
vi.mock("@/lib/live-driver", () => ({
  openDriverChannels: () => ({ send: vi.fn(), close: vi.fn() }),
}));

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

  // Dos posiciones seguidas: la segunda sale al cumplirse el intervalo, no un minuto después.
  await act(async () => onPosition({ coords: { latitude: -13.53, longitude: -71.97 } }));
  await act(async () => onPosition({ coords: { latitude: -13.54, longitude: -71.97 } }));
  await act(() => vi.advanceTimersByTimeAsync(5_000));
  expect(upsert).toHaveBeenLastCalledWith([expect.objectContaining({ lat: -13.54 })]);
  const calls = upsert.mock.calls.length;

  await act(async () => onError());
  await act(() => vi.advanceTimersByTimeAsync(180_000));
  expect(upsert).toHaveBeenCalledTimes(calls);
});
