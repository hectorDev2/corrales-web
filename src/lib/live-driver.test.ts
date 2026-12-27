import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";

const { channel, state } = vi.hoisted(() => {
  const state = { receive: (_: { payload: unknown }) => {} };
  const channel = {
    on: (_type: string, _filter: unknown, cb: typeof state.receive) => {
      state.receive = cb;
      return channel;
    },
    subscribe: () => channel,
  };
  return { channel, state };
});
vi.mock("@/lib/supabase", () => ({
  supabase: { channel: () => channel, removeChannel: vi.fn() },
}));

import { useLiveDriver } from "./live-driver";

it("sigue la moto, ignora datos inválidos y vuelve a la base si no llegan avisos", () => {
  vi.useFakeTimers();
  const { result } = renderHook(() => useLiveDriver("order-1", true));
  act(() => state.receive({ payload: { lat: -13.52, lng: -71.97 } }));
  expect(result.current).toEqual({ lat: -13.52, lng: -71.97 });
  act(() => state.receive({ payload: { lat: "x", lng: 500 } }));
  expect(result.current).toEqual({ lat: -13.52, lng: -71.97 });
  act(() => vi.advanceTimersByTime(15_000));
  expect(result.current).toBeNull();
  vi.useRealTimers();
});
