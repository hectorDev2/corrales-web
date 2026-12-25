"use client";

import { useRouter } from "next/navigation";
import Script from "next/script";
import { useState, useSyncExternalStore } from "react";
import { toast } from "sonner";

import { CARD_PAYMENT_ENABLED, openCulqiModal } from "@/components/checkout/culqiCheckout";
import { OrderConfirmation } from "@/components/checkout/OrderConfirmation";
import { OrderSummary } from "@/components/checkout/OrderSummary";
import { useCartStore } from "@/store/cart";
import { useTableSession } from "@/store/table-session";

const noopSubscribe = () => () => {};

export function TableCheckoutForm() {
  const router = useRouter();
  const mounted = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const table = useTableSession((s) => s.table);
  const items = useCartStore((s) => s.items);
  const clearCart = useCartStore((s) => s.clearCart);
  const addOrder = useTableSession((s) => s.addOrder);
  const total = useCartStore((s) => s.total);
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  const [sending, setSending] = useState(false);
  const [sentOrder, setSentOrder] = useState<number | null>(null);
  const [method, setMethod] = useState<"culqi" | "cash" | "pos">(
    CARD_PAYMENT_ENABLED ? "culqi" : "cash",
  );
  const [cashTendered, setCashTendered] = useState("");
  const [paidAtCounter, setPaidAtCounter] = useState(false);

  if (!mounted) return null;
  if (!table) return null;

  if (sentOrder !== null) {
    return (
      <OrderConfirmation
        title={
          paidAtCounter
            ? `¡Pedido #${sentOrder} enviado a cocina!`
            : `¡Pago confirmado! Pedido #${sentOrder} enviado a cocina`
        }
        message={
          paidAtCounter
            ? `Lo llevaremos a la Mesa ${table.label}. El cajero se acercará a cobrarte.`
            : `Lo llevaremos a la Mesa ${table.label}. Ya no tienes que pagar en caja.`
        }
        primaryHref="/mesa/mis-pedidos"
        primaryLabel="Ver estado de mi pedido"
        actionHref="/mesa/carta"
        actionLabel="Pedir algo más"
      />
    );
  }

  const orderItems = () =>
    items.map((item) => ({
      product_id: item.product.id,
      variant_id: item.variant.id,
      quantity: item.quantity,
      selected_options: Object.values(item.selectedOptions).flatMap((options) =>
        options.map((option) => ({ option_id: option.optionId, quantity: option.quantity })),
      ),
    }));

  async function handleCounterPay() {
    if (!table || items.length === 0) return;
    const tendered = Number(cashTendered);
    if (method === "cash" && !(tendered >= total())) {
      toast.error(`Indica con cuánto pagas (mínimo S/ ${total().toFixed(2)}).`);
      return;
    }
    setSending(true);
    try {
      const res = await fetch("/api/mesa/pedido-caja", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tableToken: table.token,
          customerName: name.trim(),
          customerNotes: notes.trim(),
          items: orderItems(),
          paymentMethod: method,
          cashTendered: method === "cash" ? tendered : undefined,
        }),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error ?? "No se pudo enviar el pedido.");
      }
      const { orderNumber } = (await res.json()) as { orderNumber: number };
      addOrder(orderNumber);
      clearCart();
      setPaidAtCounter(true);
      setSentOrder(orderNumber);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo enviar el pedido.");
    } finally {
      setSending(false);
    }
  }

  function handlePay() {
    if (!table || items.length === 0) return;
    const tableToken = table.token;
    const amountInCents = Math.round(total() * 100);

    openCulqiModal(
      amountInCents,
      async (tokenId, email) => {
        setSending(true);
        try {
          const res = await fetch("/api/payment/table-charge", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              token: tokenId,
              email,
              tableToken,
              customerName: name.trim(),
              customerNotes: notes.trim(),
              items: orderItems(),
            }),
          });

          if (!res.ok) {
            const err = (await res.json()) as { error?: string };
            throw new Error(err.error ?? "Pago rechazado.");
          }

          const { orderNumber } = (await res.json()) as { orderNumber: number };
          addOrder(orderNumber);
          clearCart();
          setSentOrder(orderNumber);
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "No pudimos procesar el pago.");
        } finally {
          setSending(false);
        }
      },
      (errMsg) => toast.error(errMsg),
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-6 py-20 text-center">
        <h1 className="text-on-surface text-2xl font-black tracking-tighter">
          Tu pedido está vacío
        </h1>
        <button
          type="button"
          onClick={() => router.push("/mesa/carta")}
          className="bg-primary text-on-primary rounded-xl px-6 py-3 font-bold"
        >
          Ver la carta
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <Script src="https://js.culqi.com/checkout-js" strategy="lazyOnload" />
      <header className="mb-8">
        <h1 className="text-on-surface mb-2 text-3xl font-black tracking-tighter">
          Pedido para la Mesa {table.label}
        </h1>
        <p className="text-on-surface-variant leading-relaxed">
          Elige cómo pagar: tu pedido llega a cocina y te lo llevamos a la mesa.
        </p>
      </header>

      <div className="grid grid-cols-1 items-start gap-8 md:grid-cols-2">
        <section className="shadow-card space-y-6 rounded-3xl bg-white p-6">
          <div className="space-y-1.5">
            <label
              htmlFor="table-name"
              className="text-on-surface-variant ml-1 text-xs font-bold tracking-widest uppercase"
            >
              Tu nombre <span className="font-normal normal-case">(opcional)</span>
            </label>
            <input
              id="table-name"
              value={name}
              maxLength={80}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Juan"
              className="bg-surface-container-high focus:ring-primary/20 placeholder:text-outline text-on-surface w-full rounded-xl border-none px-4 py-4 focus:ring-2 focus:outline-none"
            />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="table-notes"
              className="text-on-surface-variant ml-1 text-xs font-bold tracking-widest uppercase"
            >
              Notas del pedido
            </label>
            <textarea
              id="table-notes"
              value={notes}
              maxLength={200}
              rows={3}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej. Sin cremas, salsa aparte"
              className="bg-surface-container-high focus:ring-primary/20 placeholder:text-outline text-on-surface w-full resize-none rounded-xl border-none px-4 py-4 focus:ring-2 focus:outline-none"
            />
          </div>
        </section>

        <aside className="space-y-6 md:sticky md:top-24">
          <OrderSummary />
          <div role="radiogroup" aria-label="Forma de pago" className="grid auto-cols-fr grid-flow-col gap-2">
            {(
              [
                ["culqi", "Tarjeta online"],
                ["cash", "Efectivo en caja"],
                ["pos", "Tarjeta con POS"],
              ] as const
            )
              .filter(([id]) => id !== "culqi" || CARD_PAYMENT_ENABLED)
              .map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={method === id}
                onClick={() => setMethod(id)}
                className={`min-h-14 rounded-xl px-2 text-sm font-bold ${
                  method === id ? "bg-primary text-on-primary" : "bg-surface-container-high text-on-surface-variant"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {method === "cash" && (
            <div className="space-y-1.5">
              <label htmlFor="cash-tendered" className="text-on-surface-variant ml-1 text-xs font-bold tracking-widest uppercase">
                ¿Con cuánto pagas? (S/)
              </label>
              <input
                id="cash-tendered"
                type="number"
                inputMode="decimal"
                min={total()}
                step="0.10"
                value={cashTendered}
                onChange={(e) => setCashTendered(e.target.value)}
                placeholder={`Mínimo ${total().toFixed(2)}`}
                className="bg-surface-container-high text-on-surface w-full rounded-xl border-none px-4 py-4 focus:outline-none"
              />
            </div>
          )}
          {method === "pos" && (
            <p className="text-on-surface-variant text-sm">El cajero llevará el POS a tu mesa.</p>
          )}
          <button
            type="button"
            disabled={sending}
            onClick={method === "culqi" ? handlePay : () => void handleCounterPay()}
            className="bg-primary text-on-primary shadow-primary/30 flex w-full items-center justify-center gap-3 rounded-2xl py-5 text-lg font-black tracking-tight shadow-lg transition-all active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {sending
              ? "Procesando…"
              : method === "culqi"
                ? `Pagar S/ ${total().toFixed(2)} y enviar a cocina`
                : `Enviar a cocina · pago en caja`}
          </button>
          <p className="text-on-surface-variant text-center text-xs">
            {method === "culqi" ? "Pago 100% seguro con tarjeta · Powered by Culqi" : "Pagas al cajero en tu mesa"}
          </p>
        </aside>
      </div>
    </div>
  );
}
