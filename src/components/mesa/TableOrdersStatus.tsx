"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

import type { TableOrderStatus } from "@/app/api/mesa/pedidos/route";
import { supabase } from "@/lib/supabase";
import { useTableSession } from "@/store/table-session";

const noopSubscribe = () => () => {};
/** Respaldo por si el aviso instantáneo no llega (sin conexión de tiempo real). */
const REFRESH_MS = 10_000;

const STEPS = [
  { key: "pendiente", label: "Recibido", icon: "receipt_long" },
  { key: "preparando", label: "En preparación", icon: "skillet" },
  { key: "listo", label: "Listo", icon: "room_service" },
  { key: "entregado", label: "Servido", icon: "restaurant" },
] as const;

const STEP_INDEX: Record<TableOrderStatus["status"], number> = {
  pendiente: 0,
  preparando: 1,
  listo: 2,
  en_camino: 2,
  entregado: 3,
  cancelado: -1,
};

const MESSAGE: Record<TableOrderStatus["status"], string> = {
  pendiente: "Cocina ya recibió tu pedido.",
  preparando: "Estamos preparando tu pedido.",
  listo: "¡Tu pedido está listo! En un momento te lo llevamos.",
  en_camino: "¡Tu pedido está listo! En un momento te lo llevamos.",
  entregado: "Pedido servido. ¡Buen provecho!",
  cancelado: "Este pedido fue cancelado. Si tienes dudas, pregunta al mozo.",
};

export interface OrderFlow {
  steps: readonly { key: string; label: string; icon: string }[];
  index: Record<TableOrderStatus["status"], number>;
  message: Record<TableOrderStatus["status"], string>;
}

const TABLE_FLOW: OrderFlow = { steps: STEPS, index: STEP_INDEX, message: MESSAGE };

/** Estado en vivo de los pedidos hechos desde la mesa (se consulta cada 10 s). */
export function TableOrdersStatus() {
  const mounted = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const table = useTableSession((s) => s.table);
  const orderNumbers = useTableSession((s) => s.orders);
  const [orders, setOrders] = useState<TableOrderStatus[] | null>(null);
  const [failed, setFailed] = useState(false);

  const key = orderNumbers.join(",");
  const load = useCallback(async () => {
    if (!table || !key) return;
    try {
      const res = await fetch(
        `/api/mesa/pedidos?mesa=${encodeURIComponent(table.token)}&n=${key}`,
        {
          cache: "no-store",
        },
      );
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { orders: TableOrderStatus[] };
      setOrders(data.orders);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [table, key]);

  useEffect(() => {
    const first = setTimeout(() => void load(), 0);
    const timer = setInterval(() => void load(), REFRESH_MS);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [load]);

  // Aviso instantáneo: la base emite por el canal de la mesa cuando cocina cambia
  // el estado de un pedido (ver migración table_order_status_broadcast).
  const tableToken = table?.token;
  useEffect(() => {
    if (!tableToken) return;
    const channel = supabase
      .channel(`mesa:${tableToken}`)
      .on("broadcast", { event: "order_status" }, () => void load())
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [tableToken, load]);

  if (!mounted) return null;

  if (!table || orderNumbers.length === 0) {
    return (
      <Empty
        title="Aún no tienes pedidos en esta mesa"
        text="Cuando pagues un pedido desde la mesa, aquí verás cómo avanza."
      />
    );
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-8">
      <header className="mb-6">
        <p className="text-secondary text-xs font-bold tracking-widest uppercase">
          Mesa {table.label}
        </p>
        <h1 className="text-on-surface text-3xl font-black tracking-tighter">Mis pedidos</h1>
        <p className="text-on-surface-variant mt-1 text-sm">
          Se actualiza solo cada pocos segundos.
        </p>
      </header>

      {failed && (
        <p className="mb-4 rounded-xl bg-[#fdf1d6] px-4 py-3 text-sm font-bold text-[#7a4b00]">
          No pudimos actualizar el estado. Revisa tu conexión; volveremos a intentarlo.
        </p>
      )}

      {orders === null ? (
        <p className="text-on-surface-variant py-16 text-center font-bold">
          Consultando tu pedido…
        </p>
      ) : orders.length === 0 ? (
        <Empty
          title="No encontramos tus pedidos"
          text="Puede que sean de otro día. Pregunta al mozo si tienes dudas."
        />
      ) : (
        <ul className="space-y-4">
          {orders.map((order) => (
            <OrderStatusCard key={order.order_number} order={order} />
          ))}
        </ul>
      )}

      <Link
        href="/mesa/carta"
        className="bg-primary text-on-primary mt-8 flex w-full items-center justify-center rounded-2xl py-4 font-black"
      >
        Pedir algo más
      </Link>
    </div>
  );
}

export function OrderStatusCard({
  order,
  flow = TABLE_FLOW,
}: {
  order: TableOrderStatus;
  flow?: OrderFlow;
}) {
  const step = flow.index[order.status];
  const cancelled = order.status === "cancelado";
  const time = new Date(order.created_at).toLocaleTimeString("es-PE", {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <li className="shadow-card rounded-3xl bg-white p-5" aria-live="polite">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-2xl font-black tracking-tighter">Pedido #{order.order_number}</p>
        <p className="text-on-surface-variant text-sm font-bold">
          {time} · S/ {order.total.toFixed(2)}
        </p>
      </div>

      <p className={`mt-1 font-bold ${cancelled ? "text-error" : "text-on-surface"}`}>
        {flow.message[order.status]}
      </p>

      {!cancelled && (
        <ol className="mt-4 grid grid-cols-4 gap-1" aria-label="Avance del pedido">
          {flow.steps.map((s, i) => {
            const done = i <= step;
            return (
              <li key={s.key} className="flex flex-col items-center gap-1 text-center">
                <span
                  className={`flex h-11 w-11 items-center justify-center rounded-full ${
                    i === step
                      ? "bg-primary text-on-primary animate-pulse"
                      : done
                        ? "bg-primary/15 text-primary"
                        : "bg-surface-container-high text-outline"
                  }`}
                  aria-hidden="true"
                >
                  <span className="material-symbols-outlined text-2xl leading-none">{s.icon}</span>
                </span>
                <span
                  className={`text-[11px] leading-tight font-bold ${done ? "text-on-surface" : "text-outline"}`}
                >
                  {s.label}
                </span>
              </li>
            );
          })}
        </ol>
      )}

      <ul className="text-on-surface-variant mt-4 space-y-0.5 text-sm">
        {order.items.map((item, i) => (
          <li key={i}>
            <span className="text-primary font-black">{item.quantity}×</span> {item.name}
            {item.variant && <span className="opacity-70"> ({item.variant})</span>}
          </li>
        ))}
      </ul>
    </li>
  );
}

function Empty({ title, text }: { title: string; text: string }) {
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-12rem)] max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
      <span className="material-symbols-outlined text-outline text-6xl" aria-hidden="true">
        receipt_long
      </span>
      <h1 className="text-on-surface text-2xl font-black tracking-tighter">{title}</h1>
      <p className="text-on-surface-variant">{text}</p>
      <Link href="/mesa/carta" className="bg-primary text-on-primary mt-2 rounded-xl px-6 py-3 font-bold">
        Ver la carta
      </Link>
    </div>
  );
}
