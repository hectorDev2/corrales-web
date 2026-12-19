import { describe, expect, it } from "vitest";

import { receiptColumns } from "./receipt";

describe("receiptColumns", () => {
  it("validates each receipt type", () => {
    expect(receiptColumns({})).toEqual({});
    expect(receiptColumns({ receiptType: "boleta", docNumber: "12345678" })).toEqual({
      customer_doc_type: "dni",
      customer_doc_number: "12345678",
    });
    expect(receiptColumns({ receiptType: "boleta", docNumber: "123" })).toBeNull();
    expect(receiptColumns({ receiptType: "factura", docNumber: "20604262322" })).toBeNull();
    expect(
      receiptColumns({ receiptType: "factura", docNumber: "20604262322", businessName: "ACME" }),
    ).toMatchObject({ customer_doc_type: "ruc", customer_business_name: "ACME" });
    expect(receiptColumns({ receiptType: "otro", docNumber: "12345678" })).toBeNull();
  });
});
