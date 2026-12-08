import { describe, expect, it } from "vitest";

import { randomTestCard, simulatedToken, validateSimulatedCard } from "./culqiSimulator";

const now = new Date(2026, 11, 8);
const ok = { card: "4111 1111 1111 1111", expiry: "12/28", cvv: "123", email: "a@b.pe", now };

describe("simulador de Culqi", () => {
  it("acepta datos válidos", () => {
    expect(validateSimulatedCard(ok)).toBeNull();
  });

  it("rechaza tarjeta inválida, vencida, CVV o correo malos", () => {
    expect(validateSimulatedCard({ ...ok, card: "4111 1111 1111 1112" })).toMatch(/tarjeta/);
    expect(validateSimulatedCard({ ...ok, expiry: "11/26" })).toMatch(/vencida/);
    expect(validateSimulatedCard({ ...ok, cvv: "1" })).toMatch(/CVV/);
    expect(validateSimulatedCard({ ...ok, email: "x" })).toMatch(/correo/);
  });

  it("marca el token según la tarjeta de prueba", () => {
    expect(simulatedToken("4111 1111 1111 1111")).toMatch(/^sim_ok_/);
    expect(simulatedToken("4000 0200 0000 0000")).toMatch(/^sim_rejected_/);
  });

  it("autocompleta datos al azar que pasan la validación", () => {
    for (let i = 0; i < 50; i++) {
      const ok = randomTestCard("ok", now);
      const bad = randomTestCard("rejected", now);
      expect(validateSimulatedCard({ ...ok, now })).toBeNull();
      expect(validateSimulatedCard({ ...bad, now })).toBeNull();
      expect(simulatedToken(ok.card)).toMatch(/^sim_ok_/);
      expect(simulatedToken(bad.card)).toMatch(/^sim_rejected_/);
    }
  });
});
