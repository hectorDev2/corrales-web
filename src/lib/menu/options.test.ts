import { describe, expect, it } from "vitest";

import { needsOptionChoice } from "./options";

describe("needsOptionChoice", () => {
  it("exige pasar por el detalle cuando el producto tiene opciones", () => {
    expect(needsOptionChoice({ optionGroups: [{} as never] })).toBe(true);
    expect(needsOptionChoice({ hasOptions: true })).toBe(true);
  });

  it("permite agregar de un toque cuando no tiene opciones", () => {
    expect(needsOptionChoice({ optionGroups: [] })).toBe(false);
    expect(needsOptionChoice({})).toBe(false);
  });
});
