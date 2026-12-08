"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import Script from "next/script";
import { useState, useSyncExternalStore } from "react";
import { toast } from "sonner";

import { openCulqiModal } from "@/components/checkout/culqiCheckout";
import { OrderSummary } from "@/components/checkout/OrderSummary";
import { useCartStore } from "@/store/cart";
import { useTableSession } from "@/store/table-session";

const noopSubscribe = () => () => {};

export function TableCheckoutForm() {
  const router = useRouter();
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const table = useTableSession((s) => s.table);
  const items = useCartStore((s) => s.items);
  const clearCart = useCartStore((s) => s.clearCart);
  const total = useCartStore((s) => s.total);
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  const [sending, setSending] = useState(false);
  const [sentOrder, setSentOrder] = useState<number | null>(null);

  if (!mounted) return null;
  if (!table) return null;

  if (sentOrder !== null) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-6 py-20 text-center">
        <span className="material-symbols-outlined text-success text-6xl">check_circle</span>
        <h1 className="text-on-surface text-2xl font-black tracking-tighter">
          ¡Pago confirmado! Pedido #{sentOrder} enviado a cocina
        </h1>
        <p className="text-on-surface-variant">
          Lo llevaremos a la Mesa {table.label}. Ya no tienes que pagar en caja.
        </p>
        <Link href="/menu" className="bg-primary text-on-primary rounded-xl px-6 py-3 font-bold">
          Pedir algo más
        </Link>
      </div>
    );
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
              items: items.map((item) => ({
                product_id: item.product.id,
                variant_id: item.variant.id,
                quantity: item.quantity,
                selected_options: Object.values(item.selectedOptions).flatMap((options) =>
                  options.map((option) => ({
                    option_id: option.optionId,
                    quantity: option.quantity,
                  })),
                ),
              })),
            }),
          });

          if (!res.ok) {
            const err = (await res.json()) as { error?: string };
            throw new Error(err.error ?? "Pago rechazado.");
          }

          const { orderNumber } = (await res.json()) as { orderNumber: number };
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
        <h1 className="text-on-surface text-2xl font-black tracking-tighter">Tu pedido está vacío</h1>
        <button
          type="button"
          onClick={() => router.push("/menu")}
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
          Paga con tarjeta aquí mismo: al confirmarse el pago, tu pedido llega a cocina y te lo
          llevamos a la mesa.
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
          <button
            type="button"
            disabled={sending}
            onClick={handlePay}
            className="bg-primary text-on-primary shadow-primary/30 flex w-full items-center justify-center gap-3 rounded-2xl py-5 text-lg font-black tracking-tight shadow-lg transition-all active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {sending ? "Procesando pago…" : `Pagar S/ ${total().toFixed(2)} y enviar a cocina`}
          </button>
          <p className="text-on-surface-variant text-center text-xs">
            Pago 100% seguro con tarjeta · Powered by Culqi
          </p>
        </aside>
      </div>
    </div>
  );
}
