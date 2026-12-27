"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { WALLET_QR } from "@/lib/wallet";

export interface WalletStatus {
  totalCents: number;
  paidCents: number;
  payer: string | null;
}

const soles = (cents: number) => `S/ ${(cents / 100).toFixed(2)}`;

/** Instrucciones de pago y lo que falta, mientras el pedido espera completar su total. */
export function WalletPayment({ orderId, payment }: { orderId: string; payment: WalletStatus }) {
  const [qr, setQr] = useState<string | null>(null);
  const [payer, setPayer] = useState("");
  const [sending, setSending] = useState(false);
  const missing = payment.totalCents - payment.paidCents;
  const partial = payment.paidCents > 0;

  useEffect(() => {
    if (WALLET_QR) void QRCode.toDataURL(WALLET_QR, { width: 640, margin: 3 }).then(setQr);
  }, []);

  async function sendPayer(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    try {
      const res = await fetch("/api/pedido", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: orderId, payer }),
      });
      if (!res.ok) throw new Error();
      toast.success(`Buscando el pago de ${payer.trim()}`);
      setPayer("");
    } catch {
      toast.error("No pudimos guardar el nombre. Intenta de nuevo.");
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="border-primary mb-4 rounded-3xl border-2 bg-white p-5 text-center">
      <div role="status" aria-live="polite">
        {partial && (
          <p className="mb-3 rounded-xl bg-[#fdf1d6] px-4 py-3 text-sm font-bold text-[#7a4b00]">
            Pago incompleto. Recibimos {soles(payment.paidCents)} de {soles(payment.totalCents)}.
          </p>
        )}
        <p className="text-on-surface-variant text-xs font-bold tracking-widest uppercase">
          {partial ? "Te falta pagar" : "Paga exactamente"}
        </p>
        <p className="text-primary text-4xl font-black">{soles(missing)}</p>
      </div>
      <p className="text-on-surface-variant mt-1 text-sm">
        Los céntimos identifican tu pedido: paga ese monto y se confirma solo. Empezamos a preparar
        cuando el pago esté completo.
      </p>
      {qr && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={qr}
            alt="Código QR para pagar"
            width={240}
            height={240}
            className="mx-auto mt-3"
          />
          <a
            href={qr}
            download="qr-corrales.png"
            className="text-primary inline-block py-2 text-sm font-bold underline"
          >
            Guardar QR
          </a>
          <p className="text-on-surface-variant text-xs">
            ¿Estás en tu celular? Guarda el QR y súbelo desde Yape, Plin o la app de tu banco.
          </p>
        </>
      )}
      <form onSubmit={sendPayer} className="mt-4 space-y-2 text-left">
        {payment.payer && (
          <p className="text-on-surface text-sm" role="status">
            Buscamos pagos de <strong>{payment.payer}</strong>. Si ya pagaste y no se confirma,
            revisa que el nombre sea el de la cuenta.
          </p>
        )}
        <label className="text-on-surface text-sm font-bold" htmlFor="wallet-payer">
          {payment.payer ? "¿Paga otra persona?" : "¿Quién paga?"} Nombre y apellido de la cuenta
        </label>
        <input
          id="wallet-payer"
          value={payer}
          onChange={(e) => setPayer(e.target.value)}
          required
          maxLength={80}
          autoComplete="name"
          placeholder="Como sale en Yape, Plin o Lemon"
          className="bg-surface-container-high text-on-surface w-full rounded-xl px-4 py-3"
        />
        <button
          // La base solo reconoce a alguien por nombre y apellido.
          disabled={sending || !/\S\s+\S/.test(payer)}
          className="bg-primary text-on-primary w-full rounded-xl py-3 font-bold disabled:opacity-60"
        >
          {payment.payer ? "Agregar nombre" : "Guardar nombre"}
        </button>
      </form>
    </section>
  );
}
