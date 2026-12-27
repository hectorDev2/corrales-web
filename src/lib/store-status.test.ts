import { expect, it, vi } from "vitest";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/lib/supabase", () => ({ supabase: { rpc } }));

import { refreshStoreStatus } from "./store-status";

it("guarda el motivo, lo quita al reabrir y lo conserva si falla la consulta", async () => {
  rpc.mockResolvedValue({ data: "Estamos al máximo", error: null });
  expect(await refreshStoreStatus()).toBe("Estamos al máximo");

  rpc.mockResolvedValue({ data: null, error: { message: "sin red" } });
  expect(await refreshStoreStatus()).toBe("Estamos al máximo");

  rpc.mockResolvedValue({ data: null, error: null });
  expect(await refreshStoreStatus()).toBeNull();
});
