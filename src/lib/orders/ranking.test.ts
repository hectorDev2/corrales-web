import { describe, expect, it } from "vitest";

import type { AdminOrder } from "@/types/admin";

import { rankDeliveries } from "./ranking";

const order = (assigned_to: string | null, total: number, extra: Partial<AdminOrder> = {}) =>
  ({
    delivery_type: "delivery",
    status: "entregado",
    assigned_to,
    assigned_profile: assigned_to ? { full_name: assigned_to } : null,
    total,
    ...extra,
  }) as AdminOrder;

describe("rankDeliveries", () => {
  it("cuenta solo entregas de delivery con repartidor y ordena de más a menos", () => {
    const ranking = rankDeliveries([
      order("ana", 10),
      order("luis", 20),
      order("luis", 30),
      order(null, 99),
      order("ana", 99, { status: "cancelado" }),
      order("ana", 99, { delivery_type: "pickup" }),
    ]);

    expect(ranking.map((r) => [r.name, r.deliveries, r.total])).toEqual([
      ["luis", 2, 50],
      ["ana", 1, 10],
    ]);
  });
});
