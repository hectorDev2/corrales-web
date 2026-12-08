/**
 * Simulador de la ventana de pago de Culqi, para probar el flujo mientras no
 * tengamos llaves. Imita lo que hace Culqi: pide tarjeta y correo, valida los
 * datos y entrega un token. El servidor reconoce los tokens `sim_` y simula el
 * cobro (ver chargeCulqi en lib/payment/culqi-server).
 *
 * Tarjetas de prueba:
 * - 4111 1111 1111 1111 → pago aprobado
 * - 4000 0200 0000 0000 → pago rechazado (fondos insuficientes)
 */

export const SIMULATED_TOKEN_PREFIX = "sim_";
export const SIMULATED_REJECTED_CARD = "4000020000000000";

function luhn(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
}

/** Valida los datos como lo haría Culqi; devuelve el mensaje de error o null. */
export function validateSimulatedCard(input: {
  card: string;
  expiry: string;
  cvv: string;
  email: string;
  now?: Date;
}): string | null {
  const card = input.card.replace(/\s/g, "");
  if (!/^\d{13,19}$/.test(card) || !luhn(card)) return "El número de tarjeta no es válido.";

  const match = /^(\d{2})\s*\/\s*(\d{2})$/.exec(input.expiry.trim());
  if (!match) return "La fecha de vencimiento debe tener el formato MM/AA.";
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  const now = input.now ?? new Date();
  if (month < 1 || month > 12) return "El mes de vencimiento no es válido.";
  if (year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1)) {
    return "La tarjeta está vencida.";
  }

  if (!/^\d{3,4}$/.test(input.cvv.trim())) return "El CVV no es válido.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) return "El correo no es válido.";
  return null;
}

const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
const randInt = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));

/** Datos de tarjeta al azar, válidos, para probar el pago aprobado o rechazado. */
export function randomTestCard(outcome: "ok" | "rejected", now = new Date()) {
  const card = outcome === "rejected" ? SIMULATED_REJECTED_CARD : "4111111111111111";
  const month = String(randInt(1, 12)).padStart(2, "0");
  const year = String((now.getFullYear() + randInt(1, 5)) % 100).padStart(2, "0");
  const names = ["ana", "luis", "maria", "jose", "rosa", "carlos", "lucia", "pedro"];
  return {
    card: card.replace(/(\d{4})(?=\d)/g, "$1 "),
    expiry: `${month}/${year}`,
    cvv: String(randInt(100, 999)),
    email: `${pick(names)}.${randInt(10, 9999)}@${pick(["gmail.com", "hotmail.com", "outlook.com"])}`,
  };
}

/** Token simulado: lleva marcado si la tarjeta es la de rechazo. */
export function simulatedToken(card: string): string {
  const digits = card.replace(/\s/g, "");
  const outcome = digits === SIMULATED_REJECTED_CARD ? "rejected" : "ok";
  return `${SIMULATED_TOKEN_PREFIX}${outcome}_${Math.random().toString(36).slice(2, 12)}`;
}

const field = (id: string, label: string, placeholder: string, extra = "") => `
  <label style="display:block;font-size:12px;font-weight:700;color:#555;margin:12px 0 4px" for="${id}">${label}</label>
  <input id="${id}" placeholder="${placeholder}" ${extra}
    style="width:100%;box-sizing:border-box;padding:12px 14px;border:1px solid #ddd;border-radius:10px;font-size:15px;outline:none" />`;

/** Abre la ventana simulada; llama a onToken con el token y el correo. */
export function openSimulatedCulqi(
  amountInCents: number,
  onToken: (tokenId: string, email: string) => void,
) {
  const overlay = document.createElement("div");
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", "Pago con tarjeta (simulado)");
  overlay.style.cssText =
    "position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px;font-family:system-ui,sans-serif";

  const amount = (amountInCents / 100).toFixed(2);
  overlay.innerHTML = `
    <form style="background:#fff;border-radius:18px;width:100%;max-width:380px;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.3)">
      <div style="background:#00a19b;color:#fff;padding:18px 20px">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <strong style="font-size:16px">Pollería Corrales</strong>
          <button type="button" data-close aria-label="Cerrar" style="background:none;border:none;color:#fff;font-size:22px;cursor:pointer;line-height:1">×</button>
        </div>
        <div style="font-size:26px;font-weight:800;margin-top:6px">S/ ${amount}</div>
      </div>
      <div style="background:#fff4d6;color:#7a5a00;font-size:12px;padding:8px 20px;font-weight:600">
        MODO PRUEBA · No se cobra dinero real. Aprobada: 4111 1111 1111 1111 · Rechazada: 4000 0200 0000 0000
        <div style="display:flex;gap:8px;margin-top:8px">
          <button type="button" data-fill="ok" style="flex:1;padding:8px;border:1px solid #2e7d32;border-radius:8px;background:#e8f5e9;color:#2e7d32;font-size:12px;font-weight:700;cursor:pointer">⚡ Autocompletar (aprobada)</button>
          <button type="button" data-fill="rejected" style="flex:1;padding:8px;border:1px solid #c4001d;border-radius:8px;background:#fdecee;color:#c4001d;font-size:12px;font-weight:700;cursor:pointer">⚡ Autocompletar (rechazada)</button>
        </div>
      </div>
      <div style="padding:8px 20px 20px">
        ${field("sim-card", "Número de tarjeta", "4111 1111 1111 1111", 'inputmode="numeric" autocomplete="off"')}
        <div style="display:flex;gap:12px">
          <div style="flex:1">${field("sim-exp", "Vencimiento", "MM/AA", 'inputmode="numeric"')}</div>
          <div style="flex:1">${field("sim-cvv", "CVV", "123", 'inputmode="numeric"')}</div>
        </div>
        ${field("sim-email", "Correo electrónico", "tu@correo.com", 'type="email"')}
        <p data-error style="color:#c4001d;font-size:13px;min-height:18px;margin:10px 0 0"></p>
        <button type="submit" style="margin-top:8px;width:100%;padding:14px;border:none;border-radius:12px;background:#00a19b;color:#fff;font-size:16px;font-weight:800;cursor:pointer">
          Pagar S/ ${amount}
        </button>
        <p style="text-align:center;color:#999;font-size:11px;margin:10px 0 0">Simulación de Culqi Checkout</p>
      </div>
    </form>`;

  const form = overlay.querySelector("form")!;
  const value = (id: string) => overlay.querySelector<HTMLInputElement>(`#${id}`)?.value ?? "";
  const errorEl = overlay.querySelector<HTMLParagraphElement>("[data-error]")!;
  const submit = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const close = () => {
    document.removeEventListener("keydown", onKey);
    overlay.remove();
  };
  const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();

  overlay.querySelector("[data-close]")!.addEventListener("click", close);
  overlay.addEventListener("click", (e) => e.target === overlay && close());
  document.addEventListener("keydown", onKey);

  overlay.querySelectorAll<HTMLButtonElement>("[data-fill]").forEach((btn) =>
    btn.addEventListener("click", () => {
      const data = randomTestCard(btn.dataset.fill === "rejected" ? "rejected" : "ok");
      const set = (id: string, v: string) => {
        const input = overlay.querySelector<HTMLInputElement>(`#${id}`);
        if (input) input.value = v;
      };
      set("sim-card", data.card);
      set("sim-exp", data.expiry);
      set("sim-cvv", data.cvv);
      set("sim-email", data.email);
      errorEl.textContent = "";
    }),
  );

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const data = {
      card: value("sim-card"),
      expiry: value("sim-exp"),
      cvv: value("sim-cvv"),
      email: value("sim-email"),
    };
    const error = validateSimulatedCard(data);
    if (error) {
      errorEl.textContent = error;
      return;
    }
    submit.disabled = true;
    submit.textContent = "Procesando…";
    // Culqi tarda un momento en tokenizar; lo imitamos.
    setTimeout(() => {
      close();
      onToken(simulatedToken(data.card), data.email.trim());
    }, 900);
  });

  document.body.appendChild(overlay);
  overlay.querySelector<HTMLInputElement>("#sim-card")?.focus();
}
