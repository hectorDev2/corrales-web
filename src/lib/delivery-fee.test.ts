import { beforeEach, expect, it, vi } from "vitest";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/lib/supabase", () => ({ supabase: { rpc } }));

import { useCartStore } from "@/store/cart";
import { useLocationStore } from "@/store/location";

import { refreshDeliveryFee } from "./delivery-fee";

beforeEach(() => {
  rpc.mockReset();
  useLocationStore.setState({ lat: -13.52, lng: -71.97, deliveryType: "delivery" });
});

it("usa el precio de la zona y no cobra el recojo", async () => {
  rpc.mockResolvedValue({ data: 7.5, error: null });
  expect(await refreshDeliveryFee()).toBeNull();
  expect(useCartStore.getState().deliveryCost).toBe(7.5);

  useLocationStore.setState({ deliveryType: "pickup" });
  expect(await refreshDeliveryFee()).toBeNull();
  expect(useCartStore.getState().deliveryCost).toBe(0);
});

it("sin zona, sin ubicación o con error no deja precio", async () => {
  rpc.mockResolvedValue({ data: null, error: null });
  expect(await refreshDeliveryFee()).toMatch(/no llegamos/);
  expect(useCartStore.getState().deliveryCost).toBeNull();

  useLocationStore.setState({ lat: null, lng: null });
  expect(await refreshDeliveryFee()).toMatch(/Marca tu ubicación/);

  rpc.mockResolvedValue({ data: null, error: { message: "x" } });
  expect(await refreshDeliveryFee()).toMatch(/No pudimos/);
});

it("descarta el precio de una ubicación que ya cambió", async () => {
  rpc.mockImplementation(async (_name: string, { p_lat }: { p_lat: number }) => {
    if (p_lat === -13.52) useLocationStore.setState({ lat: -13.6 });
    return { data: p_lat === -13.52 ? 4 : 9, error: null };
  });
  await refreshDeliveryFee();
  expect(useCartStore.getState().deliveryCost).toBe(9);
});
