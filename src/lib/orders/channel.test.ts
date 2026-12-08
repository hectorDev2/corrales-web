import { describe, expect, it } from "vitest";

import { countByChannel, orderChannel, orderOrigin } from "./channel";

describe("sales channel", () => {
  it("puts table and pickup orders in Ventas and delivery orders in Delivery", () => {
    expect(orderChannel({ delivery_type: "dine_in", table_label: "4" })).toBe("ventas");
    expect(orderChannel({ delivery_type: "pickup", table_label: null })).toBe("ventas");
    expect(orderChannel({ delivery_type: "delivery", table_label: null })).toBe("delivery");
  });

  it("labels where each order comes from", () => {
    expect(orderOrigin({ delivery_type: "dine_in", table_label: "4" })).toBe("Mesa 4 · QR");
    expect(orderOrigin({ delivery_type: "pickup", table_label: null })).toBe("Recojo · Web");
    expect(orderOrigin({ delivery_type: "delivery", table_label: null })).toBe("Delivery · Web");
  });

  it("counts orders per channel", () => {
    expect(
      countByChannel([
        { delivery_type: "dine_in", table_label: "1" },
        { delivery_type: "pickup", table_label: null },
        { delivery_type: "delivery", table_label: null },
      ]),
    ).toEqual({ ventas: 2, delivery: 1 });
  });
});
