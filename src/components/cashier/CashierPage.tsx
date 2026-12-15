"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { type CashierOrder, changeDue, confirmPayment, getCashierOrders, isUnpaid } from "@/lib/api/cashier";
import { beep } from "@/lib/beep";
import { supabase } from "@/lib/supabase";

const money = (n: number) => `S/ ${n.toFixed(2)}`;

export function CashierPage() {
  const [orders, setOrders] = useState<CashierOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const known = useRef<Set<string> | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await getCashierOrders();
      // Aviso solo cuando entra un cobro nuevo después de la primera carga.
      if (known.current && data.some((o) => isUnpaid(o) && !known.current!.has(o.id))) {
        beep();
        toast.info("Nuevo pedido por cobrar");
      }
      known.current = new Set(data.map((o) => o.id));
      setOrders(data);
    } catch {
      toast.error("No se pudieron cargar los pedidos.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const channel = supabase
      .channel("cashier-orders")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => void load())
      .subscribe();
    const poll = setInterval(() => void load(), 30_000); // respaldo si cae el tiempo real
    return () => {
      clearInterval(poll);
      void supabase.removeChannel(channel);
    };
  }, [load]);

  async function charge(o: CashierOrder) {
    setBusy(o.id);
    try {
      await confirmPayment(o.id);
      toast.success(`Mesa ${o.table_label}: cobro registrado.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo registrar el cobro.");
    } finally {
      setBusy(null);
      void load();
    }
  }

  const unpaid = orders.filter(isUnpaid);
  // Mesas ocupadas = con pedidos en curso o sin cobrar.
  const tables = useMemo(() => {
    const m = new Map<string, number>();
    orders.forEach((o) => m.set(o.table_label, (m.get(o.table_label) ?? 0) + 1));
    return [...m.keys()].sort((a, b) => a.localeCompare(b, "es", { numeric: true }));
  }, [orders]);

  if (loading) {
    return <p className="text-on-surface-variant py-20 text-center font-bold">Cargando…</p>;
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-4">
      <section aria-label="Mesas ocupadas" className="space-y-2">
        <h2 className="text-lg font-black">Mesas ocupadas ({tables.length})</h2>
        {tables.length === 0 ? (
          <p className="text-on-surface-variant bg-surface-container-low rounded-2xl py-6 text-center text-sm font-bold">
            Todas las mesas están libres
          </p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {tables.map((t) => (
              <li key={t} className="rounded-2xl bg-[#fdf1d6] px-4 py-2 text-lg font-black text-[#7a4b00]">
                Mesa {t}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Por cobrar" className="space-y-3">
        <h2 className="text-lg font-black">Por cobrar ({unpaid.length})</h2>
        {unpaid.length === 0 && (
          <p className="text-on-surface-variant bg-surface-container-low rounded-2xl py-10 text-center text-sm font-bold">
            No hay cobros pendientes
          </p>
        )}
        <div className="grid gap-4 md:grid-cols-2">
          {unpaid.map((o) => {
            const change = changeDue(o);
            const cash = o.payment_method === "cash";
            return (
              <article key={o.id} className="bg-surface-container-lowest space-y-3 rounded-3xl border-4 border-[#e4002b] p-5 shadow-sm">
                <header className="flex items-center justify-between">
                  <p className="text-3xl font-black">Mesa {o.table_label}</p>
                  <p className="text-on-surface-variant font-bold">#{o.order_number}</p>
                </header>
                <p className="text-2xl font-black">Total {money(o.total)}</p>
                {cash ? (
                  <div className="rounded-2xl bg-[#dff1e6] p-4 text-[#1d5a38]">
                    <p className="flex items-center gap-2 text-sm font-black uppercase">
                      <span className="material-symbols-outlined">payments</span> Efectivo
                    </p>
                    {o.cash_tendered !== null && <p className="font-bold">Paga con {money(o.cash_tendered)}</p>}
                    <p className="text-3xl font-black">Vuelto: {change === null ? "—" : money(change)}</p>
                  </div>
                ) : (
                  <p className="flex items-center gap-2 rounded-2xl bg-[#e0e7ff] p-4 text-lg font-black text-[#1d4ed8]">
                    <span className="material-symbols-outlined">credit_card</span> Tarjeta: llevar el POS a la mesa
                  </p>
                )}
                <button
                  type="button"
                  disabled={busy === o.id}
                  onClick={() => void charge(o)}
                  className="bg-primary text-on-primary min-h-14 w-full rounded-2xl text-lg font-black active:scale-[0.98] disabled:opacity-60"
                >
                  {busy === o.id ? "Registrando…" : "Cobrado"}
                </button>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
