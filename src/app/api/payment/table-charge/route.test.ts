import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createSupabaseAdminClient } from "@/lib/supabase-admin";

import { POST } from "./route";

vi.mock("@/lib/supabase-admin", () => ({
  createSupabaseAdminClient: vi.fn(),
}));

const createAdminClientMock = vi.mocked(createSupabaseAdminClient);

const items = [{ product_id: "product-1", variant_id: "variant-1", quantity: 2, selected_options: [] }];

function request(body: Record<string, unknown>) {
  return new NextRequest("http://localhost/api/payment/table-charge", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

function mockAdmin(rpcResult: { data: unknown; error: unknown }) {
  const rpc = vi.fn().mockResolvedValue(rpcResult);
  const single = vi.fn().mockResolvedValue({ data: { id: "order-7", total: 24 }, error: null });
  const select = vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ single }) });
  const cancelEq = vi.fn().mockResolvedValue({ error: null });
  const update = vi.fn().mockReturnValue({ eq: cancelEq });
  const from = vi.fn().mockReturnValueOnce({ select }).mockReturnValueOnce({ update });
  createAdminClientMock.mockReturnValue({ rpc, from } as never);
  return { rpc, update, cancelEq };
}

describe("POST /api/payment/table-charge", () => {
  afterEach(() => vi.restoreAllMocks());

  it("creates the table order as a card payment and charges the database total", async () => {
    const { rpc } = mockAdmin({ data: 15, error: null });
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ id: "ch_mesa" }), { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await POST(
      request({
        token: "tkn_test",
        email: "cliente@example.com",
        tableToken: "qr-mesa-4",
        customerName: " Ana ",
        customerNotes: "Sin cremas",
        items,
      }),
    );

    expect(response.status).toBe(200);
    expect(rpc).toHaveBeenCalledWith("create_table_order", {
      p_table_token: "qr-mesa-4",
      p_customer_name: "Ana",
      p_customer_notes: "Sin cremas",
      p_items: items,
      p_payment_method: "culqi",
    });
    await expect(response.json()).resolves.toEqual({ chargeId: "ch_mesa", orderNumber: 15 });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body as string)).toMatchObject({ amount: 2400 });
  });

  it("cancels the order when the card is rejected", async () => {
    const { update, cancelEq } = mockAdmin({ data: 15, error: null });
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ user_message: "Tarjeta rechazada" }), { status: 402 }),
        ),
    );

    const response = await POST(
      request({ token: "tkn_test", email: "c@example.com", tableToken: "qr-mesa-4", items }),
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Tarjeta rechazada" });
    expect(update).toHaveBeenCalledWith({ status: "cancelado" });
    expect(cancelEq).toHaveBeenCalledWith("id", "order-7");
  });

  it("does not charge when the table is not available", async () => {
    mockAdmin({ data: null, error: { message: "Mesa no disponible." } });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const response = await POST(
      request({ token: "tkn_test", email: "c@example.com", tableToken: "viejo", items }),
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Esta mesa no está disponible. Pide ayuda al mozo.",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects requests without a payment token", async () => {
    const response = await POST(request({ email: "c@example.com", tableToken: "qr", items }));
    expect(response.status).toBe(400);
  });
});
