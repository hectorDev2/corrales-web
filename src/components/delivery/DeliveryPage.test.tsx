import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

const { upsert, state } = vi.hoisted(() => ({
  upsert: vi.fn(async (_rows: unknown) => ({ error: null })),
  state: { taken: false },
}));

// El canal de tiempo real nunca avisa.
vi.mock("@/lib/supabase", () => {
  const channel = { on: () => channel, subscribe: () => channel };
  return {
    supabase: { channel: () => channel, removeChannel: vi.fn(), from: () => ({ upsert }) },
  };
});

vi.mock("@/lib/api/delivery", () => {
  const order = {
    id: "order-1",
    order_number: 30,
    customer_name: "Ana",
    customer_phone: "999999999",
    total: 20,
    items: [],
  };
  return {
    getAvailableOrders: async () => (state.taken ? [] : [order]),
    getMyOrders: async () => (state.taken ? [order] : []),
    takeOrder: async () => {
      state.taken = true;
    },
    markDelivered: vi.fn(),
  };
});

import { DeliveryPage } from "./DeliveryPage";

it("comparte la ubicación al tomar un pedido aunque falle el tiempo real", async () => {
  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: {
      watchPosition: (onPosition: (p: unknown) => void) => {
        onPosition({ coords: { latitude: -13.52, longitude: -71.97 } });
        return 1;
      },
      clearWatch: vi.fn(),
    },
  });
  render(<DeliveryPage userId="user-1" fullName="Luis Quispe" />);

  await userEvent.click(await screen.findByRole("button", { name: /Tomar pedido/ }));

  await waitFor(() => expect(upsert).toHaveBeenCalled());
  expect(upsert.mock.calls[0][0]).toMatchObject([
    { order_id: "order-1", lat: -13.52, lng: -71.97 },
  ]);
});
