/** Contenido del QR de la cuenta que recibe los pagos. Sin él no se ofrece billetera. */
export const WALLET_QR = process.env.NEXT_PUBLIC_WALLET_QR;

const BETA_KEY = "corrales-beta-yape";

/** Solo usuarios beta: se activa en este navegador al abrir el checkout con `?beta=yape`. */
export function isWalletBeta() {
  if (new URLSearchParams(window.location.search).get("beta") === "yape") {
    localStorage.setItem(BETA_KEY, "1");
  }
  return Boolean(WALLET_QR) && localStorage.getItem(BETA_KEY) === "1";
}

/** Pedido con billetera cuyo total todavía no se completó. */
export function awaitsWallet(o: {
  payment_method: string;
  paid_at?: string | null;
  status: string;
}) {
  return o.payment_method === "yape" && !o.paid_at && o.status === "pendiente";
}
