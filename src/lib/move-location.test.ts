import { beforeEach, describe, expect, it, vi } from "vitest";

import { useLocationStore } from "@/store/location";

const { reverseGeocode } = vi.hoisted(() => ({ reverseGeocode: vi.fn() }));
vi.mock("@/components/checkout/MapboxAutocomplete", () => ({ reverseGeocode }));

import { moveLocation, refreshStaleLocation } from "./move-location";

const HOME = { lat: -13.527077, lng: -71.964037 };
const AWAY = { lat: -13.5167, lng: -71.9788 };
const address = () => useLocationStore.getState().address;

function permission(state: string) {
  Object.defineProperty(navigator, "permissions", {
    configurable: true,
    value: { query: async () => ({ state }) },
  });
}

beforeEach(() => {
  reverseGeocode.mockReset();
  useLocationStore.setState({ address: "Jirón Anta, Wanchaq 123", ...HOME, savedAt: 0 });
});

describe("moveLocation", () => {
  it("cambia la dirección al pasar a otra calle", async () => {
    reverseGeocode.mockResolvedValue("Av. El Sol");
    await moveLocation(AWAY);
    expect(useLocationStore.getState()).toMatchObject({ address: "Av. El Sol", ...AWAY });
  });

  it("conserva el número de casa en la misma calle y el texto si no hay resultado", async () => {
    reverseGeocode.mockResolvedValueOnce("Jirón Anta, Wanchaq").mockResolvedValueOnce(null);
    await moveLocation({ ...HOME, lat: -13.5271 });
    await moveLocation({ ...HOME, lat: -13.5272 });
    expect(address()).toBe("Jirón Anta, Wanchaq 123");
  });

  it("ignora la respuesta de un punto anterior", async () => {
    let answerFirst = (_: string) => {};
    reverseGeocode
      .mockReturnValueOnce(new Promise((resolve) => (answerFirst = resolve)))
      .mockResolvedValueOnce("Calle Nueva");
    const first = moveLocation(AWAY);
    await moveLocation(HOME);
    answerFirst("Calle Vieja");
    await first;
    expect(address()).toBe("Calle Nueva");
  });
});

describe("refreshStaleLocation", () => {
  it("actualiza una ubicación de otro día si el cliente está lejos", async () => {
    permission("granted");
    reverseGeocode.mockResolvedValue("Av. El Sol");
    expect(await refreshStaleLocation(async () => AWAY)).toBe(true);
    expect(address()).toBe("Av. El Sol");
  });

  it("no la toca si es reciente, si sigue cerca o si no hay permiso", async () => {
    permission("granted");
    expect(await refreshStaleLocation(async () => HOME)).toBe(false);
    useLocationStore.setState({ savedAt: Date.now() });
    expect(await refreshStaleLocation(async () => AWAY)).toBe(false);
    useLocationStore.setState({ savedAt: 0 });
    permission("prompt");
    expect(await refreshStaleLocation(async () => AWAY)).toBe(false);
    expect(address()).toBe("Jirón Anta, Wanchaq 123");
  });
});
