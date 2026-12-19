export type ReceiptType = "nota" | "boleta" | "factura";

export interface ReceiptInput {
  receiptType?: unknown;
  docNumber?: unknown;
  businessName?: unknown;
}

/**
 * Columnas fiscales del pedido. `{}` = nota de venta (solo el nombre, no va a SUNAT);
 * `null` = datos inválidos.
 */
export function receiptColumns({ receiptType = "nota", docNumber, businessName }: ReceiptInput) {
  if (receiptType === "nota") return {};
  if (typeof docNumber !== "string") return null;
  if (receiptType === "boleta") {
    return /^\d{8}$/.test(docNumber)
      ? { customer_doc_type: "dni", customer_doc_number: docNumber }
      : null;
  }
  const name = typeof businessName === "string" ? businessName.trim() : "";
  return receiptType === "factura" && /^\d{11}$/.test(docNumber) && name
    ? { customer_doc_type: "ruc", customer_doc_number: docNumber, customer_business_name: name }
    : null;
}
