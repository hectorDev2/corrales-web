import { z } from "zod";

import { receiptColumns } from "@/lib/receipt";

export const checkoutSchema = z
  .object({
    name: z
      .string()
      .min(3, "El nombre debe tener al menos 3 caracteres")
      .max(80, "Nombre demasiado largo"),
    phone: z
      .string()
      .regex(/^\d{9}$/, "Ingresa un número de 9 dígitos"),
    deliveryType: z.enum(["delivery", "pickup"]),
    address: z.string().optional(),
    notes: z.string().max(200, "Máximo 200 caracteres").optional(),
    receiptType: z.enum(["nota", "boleta", "factura"]),
    docNumber: z.string().optional(),
    businessName: z.string().max(100, "Máximo 100 caracteres").optional(),
  })
  .refine(
    (data) => data.deliveryType === "pickup" || (data.address && data.address.length >= 5),
    {
      message: "Ingresa una dirección válida",
      path: ["address"],
    },
  )
  .superRefine((data, ctx) => {
    if (receiptColumns(data)) return;
    const factura = data.receiptType === "factura";
    const validDoc = new RegExp(factura ? "^\\d{11}$" : "^\\d{8}$").test(data.docNumber ?? "");
    ctx.addIssue({
      code: "custom",
      path: [validDoc ? "businessName" : "docNumber"],
      message: validDoc
        ? "Ingresa la razón social"
        : factura
          ? "El RUC tiene 11 dígitos"
          : "El DNI tiene 8 dígitos",
    });
  });

export type CheckoutFormData = z.infer<typeof checkoutSchema>;
