import { toast } from "sonner";

import { openSimulatedCulqi } from "./culqiSimulator";

/** En producción solo se ofrece tarjeta si Culqi está configurado; en desarrollo se simula. */
export const CARD_PAYMENT_ENABLED =
  Boolean(process.env.NEXT_PUBLIC_CULQI_PUBLIC_KEY) || process.env.NODE_ENV !== "production";

/** Abre la ventana de pago de Culqi; entrega el token de la tarjeta y el correo del cliente. */
export function openCulqiModal(
  amountInCents: number,
  onToken: (tokenId: string, email: string) => void,
  onError: (msg: string) => void,
) {
  // Sin llave pública todavía: simulamos la ventana de Culqi (modo prueba).
  if (!process.env.NEXT_PUBLIC_CULQI_PUBLIC_KEY) {
    openSimulatedCulqi(amountInCents, onToken);
    return;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const CulqiCheckout = (window as any).CulqiCheckout;
  if (!CulqiCheckout) {
    toast.error("Cargando pasarela de pago, intenta en un momento.");
    return;
  }

  const publicKey = process.env.NEXT_PUBLIC_CULQI_PUBLIC_KEY;

  let instance: ReturnType<typeof CulqiCheckout>;
  try {
    instance = new CulqiCheckout(publicKey, {
      title: "Pollería Corrales",
      currency: "PEN",
      amount: amountInCents,
    });
  } catch {
    toast.error(
      "⚠️ La llave pública de Culqi no es válida. Verifica el valor de NEXT_PUBLIC_CULQI_PUBLIC_KEY.",
      { duration: 8000 },
    );
    return;
  }

  instance.culqi = function () {
    if (instance.token) {
      onToken(instance.token.id, instance.token.email);
    } else if (instance.error) {
      const msg: string = instance.error.user_message ?? "";
      if (
        msg.toLowerCase().includes("llave") ||
        msg.toLowerCase().includes("pública") ||
        msg.toLowerCase().includes("válida")
      ) {
        toast.error(`⚠️ Culqi: ${msg} — Verifica la llave pública en las variables de entorno.`, {
          duration: 8000,
        });
      } else {
        onError(msg || "Error en el pago.");
      }
    }
  };

  instance.open();
}
