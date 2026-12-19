import { describe, expect, it } from "vitest";

import { redactUrl } from "./SiteAnalytics";

describe("redactUrl", () => {
  it("oculta identificadores de pedido y mesa, y deja el resto", () => {
    const id = "3f2b8c1a-9d4e-4f6a-b1c2-7e8d9a0b1c2d";
    expect(redactUrl(`https://x.pe/pedido/${id}`)).toBe("https://x.pe/pedido/[id]");
    expect(redactUrl(`https://x.pe/mesa/${id}?a=1`)).toBe("https://x.pe/mesa/[id]?a=1");
    expect(redactUrl("https://x.pe/mesa/carta")).toBe("https://x.pe/mesa/carta");
  });
});
