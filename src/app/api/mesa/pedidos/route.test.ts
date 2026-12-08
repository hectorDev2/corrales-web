import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createSupabaseAdminClient } from "@/lib/supabase-admin";

import { GET } from "./route";

vi.mock("@/lib/supabase-admin", () => ({ createSupabaseAdminClient: vi.fn() }));
const createAdminClientMock = vi.mocked(createSupabaseAdminClient);

function request(query: string) {
  return new NextRequest(`http://localhost/api/mesa/pedidos?${query}`);
}

/** Cliente falso: la mesa (o null) y luego los pedidos; registra los filtros usados. */
function mockAdmin(table: { id: string } | null, orders: unknown[] = []) {
  const calls: Record<string, unknown[]> = {};
  const record =
    (name: string) =>
    (...args: unknown[]) => {
      calls[name] = args;
      return builder;
    };
  const builder: Record<string, unknown> = {};
  for (const m of ["select", "eq", "in", "gte", "order"]) builder[m] = record(m);
  builder.maybeSingle = vi.fn().mockResolvedValue({ data: table });
  builder.then = (resolve: (v: unknown) => void) => resolve({ data: orders, error: null });
  const eqCalls: unknown[][] = [];
  builder.eq = (...args: unknown[]) => {
    eqCalls.push(args);
    return builder;
  };
  createAdminClientMock.mockReturnValue({ from: vi.fn().mockReturnValue(builder) } as never);
  return { calls, eqCalls };
}

describe("GET /api/mesa/pedidos", () => {
  afterEach(() => vi.restoreAllMocks());

  it("rechaza la consulta sin mesa o sin números de pedido", async () => {
    expect((await GET(request("n=1"))).status).toBe(400);
    expect((await GET(request("mesa=qr&n=abc"))).status).toBe(400);
  });

  it("no revela nada si la mesa no existe o está inactiva", async () => {
    mockAdmin(null);
    expect((await GET(request("mesa=falso&n=5"))).status).toBe(404);
  });

  it("devuelve solo el estado de los pedidos de esa mesa, sin datos del cliente", async () => {
    const { calls, eqCalls } = mockAdmin({ id: "table-1" }, [
      {
        order_number: 5,
        status: "preparando",
        created_at: "2026-12-08T20:00:00Z",
        total: "24.00",
        customer_name: "no debe salir",
        order_items: [{ product_name: "1/4 Pollo", variant_label: null, quantity: 2 }],
      },
    ]);
    const res = await GET(request("mesa=qr-ok&n=5,x,7"));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(eqCalls).toContainEqual(["table_id", "table-1"]);
    expect(calls.in).toEqual(["order_number", [5, 7]]);
    expect(body.orders).toEqual([
      {
        order_number: 5,
        status: "preparando",
        created_at: "2026-12-08T20:00:00Z",
        total: 24,
        items: [{ name: "1/4 Pollo", variant: null, quantity: 2 }],
      },
    ]);
  });
});
