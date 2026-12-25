import { afterEach, describe, expect, it, vi } from "vitest";

import { chargeCulqi } from "./culqi-server";

const base = { amount: 2400, email: "c@example.com", description: "Prueba" };

describe("chargeCulqi en modo prueba", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("aprueba un token simulado sin llamar a Culqi cuando no hay llave privada", async () => {
    vi.stubEnv("CULQI_PRIVATE_KEY", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const result = await chargeCulqi({ ...base, token: "sim_ok_abc123" });
    expect(result.status).toBe("ok");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rechaza el token simulado de la tarjeta de rechazo", async () => {
    vi.stubEnv("CULQI_PRIVATE_KEY", "");
    const result = await chargeCulqi({ ...base, token: "sim_rejected_abc123" });
    expect(result).toMatchObject({ status: "rejected" });
  });

  it("en producción nunca aprueba un token simulado, aunque falte la llave", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CULQI_PRIVATE_KEY", "");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, json: async () => ({}) }));
    const result = await chargeCulqi({ ...base, token: "sim_ok_abc123" });
    expect(result.status).toBe("rejected");
  });

  it("con llave privada envía el token a Culqi (no hay simulación)", async () => {
    vi.stubEnv("CULQI_PRIVATE_KEY", "sk_test_x");
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ user_message: "Token inválido" }),
    });
    vi.stubGlobal("fetch", fetchMock);
    const result = await chargeCulqi({ ...base, token: "sim_ok_abc123" });
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(result).toEqual({ status: "rejected", message: "Token inválido" });
  });
});
