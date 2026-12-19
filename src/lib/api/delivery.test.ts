import { describe, expect, it, vi } from "vitest";

import { markDelivered } from "./delivery";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/lib/supabase", () => ({ supabase: { rpc } }));

describe("markDelivered", () => {
  it("only succeeds with the right code", async () => {
    rpc.mockResolvedValueOnce({ data: "ok", error: null });
    await expect(markDelivered("o1", "1234")).resolves.toBeUndefined();
    expect(rpc).toHaveBeenCalledWith("confirm_delivery", { p_order_id: "o1", p_code: "1234" });

    rpc.mockResolvedValueOnce({ data: "wrong", error: null });
    await expect(markDelivered("o1", "0000")).rejects.toThrow("Código incorrecto");
    rpc.mockResolvedValueOnce({ data: "locked", error: null });
    await expect(markDelivered("o1", "0000")).rejects.toThrow("Demasiados intentos");
  });
});
