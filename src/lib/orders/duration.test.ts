import { describe, expect, it } from "vitest";

import { formatDuration } from "./duration";

describe("formatDuration", () => {
  it("muestra minutos u horas, y nada si falta un dato", () => {
    expect(formatDuration("2026-01-01T10:00:00Z", "2026-01-01T10:25:00Z")).toBe("25 min");
    expect(formatDuration("2026-01-01T10:00:00Z", "2026-01-01T11:05:00Z")).toBe("1 h 05 min");
    expect(formatDuration("2026-01-01T10:00:00Z", null)).toBeNull();
  });
});
