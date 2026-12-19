import { describe, expect, it, vi } from "vitest";

describe("sendToNubefact", () => {
  it("keeps the charged total with IGV included", async () => {
    vi.stubEnv("NUBEFACT_API_URL", "https://nubefact.test");
    vi.stubEnv("NUBEFACT_API_KEY", "key");
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}"));
    vi.stubGlobal("fetch", fetchMock);
    const { sendToNubefact } = await import("./nubefact");

    await sendToNubefact({
      invoiceType: "boleta",
      series: "BDEV",
      number: 1,
      docType: "dni",
      docNumber: "12345678",
      businessName: "Ana",
      address: "",
      items: [{ name: "Chicha", quantity: 10, unitPrice: 13 }],
    });

    const payload = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(payload.total).toBe(130);
    expect(payload.total_gravada + payload.total_igv).toBeCloseTo(130, 2);
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
});
