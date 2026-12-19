"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import {
  type KitchenOrder,
  type KitchenStatus,
  advanceKitchenOrder,
  getKitchenOrders,
  getShowcase,
  itemLabel,
  setShowcaseSlot,
} from "@/lib/api/kitchen";
import { beep } from "@/lib/beep";
import { supabase } from "@/lib/supabase";
import type { ProductStation } from "@/types/admin";

type StationFilter = "todas" | ProductStation;

const STATIONS: { id: StationFilter; label: string; icon: string }[] = [
  { id: "todas", label: "Todo", icon: "apps" },
  { id: "cocina", label: "Cocina", icon: "skillet" },
  { id: "horno", label: "Horno", icon: "outdoor_grill" },
  { id: "barra", label: "Barra", icon: "local_bar" },
];

/**
 * Destino del pedido, bien visible: cocina sabe si sirve en plato (mesa) o
 * empaca para llevar (delivery o recojo). Colores distintos a los de estado.
 */
const DESTINATION = {
  dine_in: { label: "Mesa", hint: "Servir en plato", icon: "table_restaurant", cls: "bg-[#1d4ed8] text-white" },
  delivery: { label: "Delivery", hint: "Empacar para llevar", icon: "delivery_dining", cls: "bg-[#6d28d9] text-white" },
  pickup: { label: "Para recoger", hint: "Empacar para llevar", icon: "shopping_bag", cls: "bg-[#0f766e] text-white" },
} as const;

function minutesSince(iso: string, now: number) {
  return Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));
}

function readStored<T extends string>(key: string, fallback: T, allowed: readonly T[]): T {
  try {
    const v = localStorage.getItem(key) as T | null;
    return v && allowed.includes(v) ? v : fallback;
  } catch {
    return fallback;
  }
}

export function KitchenPage() {
  const [orders, setOrders] = useState<KitchenOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [station, setStation] = useState<StationFilter>("todas");
  const [tab, setTab] = useState<KitchenStatus>("pendiente");
  const [sound, setSound] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [showcase, setShowcase] = useState<(string | null)[]>([null, null, null, null, null]);
  const knownIds = useRef<Set<string> | null>(null);
  const soundRef = useRef(false);

  useEffect(() => {
    // Preferencias guardadas en este equipo (cada puesto recuerda su estación).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStation(readStored<StationFilter>("kitchen-station", "todas", ["todas", "cocina", "horno", "barra"]));
    const stored = readStored("kitchen-sound", "off", ["on", "off"]) === "on";
    setSound(stored);
    soundRef.current = stored;
  }, []);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const load = useCallback(async () => {
    try {
      const data = await getKitchenOrders();
      // Aviso sonoro solo cuando entra un pedido nuevo después de la primera carga.
      if (knownIds.current) {
        const fresh = data.some((o) => o.status === "pendiente" && !knownIds.current!.has(o.id));
        if (fresh && soundRef.current) beep();
      }
      knownIds.current = new Set(data.map((o) => o.id));
      setOrders(data);
    } catch {
      toast.error("No se pudieron cargar los pedidos.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const loadShowcase = () => void getShowcase().then(setShowcase).catch(() => {});
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    loadShowcase();
    const channel = supabase
      .channel("kitchen-orders")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => void load())
      .on("postgres_changes", { event: "*", schema: "public", table: "kitchen_showcase" }, loadShowcase)
      .subscribe();
    // Respaldo por si se pierde la conexión en tiempo real.
    const poll = setInterval(() => {
      void load();
      loadShowcase();
    }, 30_000);
    return () => {
      clearInterval(poll);
      void supabase.removeChannel(channel);
    };
  }, [load]);

  function chooseStation(next: StationFilter) {
    setStation(next);
    try {
      localStorage.setItem("kitchen-station", next);
    } catch {
      /* ignorar */
    }
  }

  function toggleSound() {
    const next = !sound;
    setSound(next);
    soundRef.current = next;
    try {
      localStorage.setItem("kitchen-sound", next ? "on" : "off");
    } catch {
      /* ignorar */
    }
    if (next) beep(); // también confirma que se escucha
  }

  async function advance(order: KitchenOrder, next: "preparando" | "listo" | "entregado") {
    // Se actualiza al instante; el tiempo real confirma después.
    setOrders((prev) =>
      next === "entregado"
        ? prev.filter((o) => o.id !== order.id)
        : prev.map((o) => (o.id === order.id ? { ...o, status: next } : o)),
    );
    if (next === "listo") {
      toast.success(`Pedido #${order.order_number} listo.`);
    }
    try {
      await advanceKitchenOrder(order.id, next);
    } catch {
      toast.error("No se pudo actualizar el pedido.");
      void load();
    }
  }

  // Espacio → pedido que lo ocupa. Si el pedido ya no está en «listo» (lo cerró otro), el espacio cuenta como libre.
  const slots = showcase.map((id) => orders.find((o) => o.id === id && o.status === "listo") ?? null);

  // Cada puesto ve solo los productos de su estación.
  const visible = useMemo(
    () =>
      orders
        .map((o) => ({ ...o, items: station === "todas" ? o.items : o.items.filter((i) => i.station === station) }))
        .filter((o) => o.items.length > 0),
    [orders, station],
  );
  const byStatus = {
    pendiente: visible.filter((o) => o.status === "pendiente"),
    preparando: visible.filter((o) => o.status === "preparando"),
    listo: visible.filter((o) => o.status === "listo"),
  };

  // Todo pedido listo de mesa o recojo que no esté en la vitrina ocupa un espacio libre (delivery lo recoge el repartidor).
  // `tried` evita reintentar sin fin si el guardado falla.
  const tried = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (loading) return;
    const free = slots.flatMap((o, i) => (o === null ? [i] : []));
    orders
      .filter((o) => o.status === "listo" && o.delivery_type !== "delivery" && !slots.some((s) => s?.id === o.id) && !tried.current.has(o.id))
      .slice(0, free.length)
      .forEach((o, k) => {
        tried.current.add(o.id);
        void putInShowcase(free[k], o.id);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders, showcase, loading]);

  // Por preparar: todo lo que cocina aún debe a los clientes (nuevos + en preparación).
  const demand = useMemo(() => {
    const m = new Map<string, number>();
    visible
      .filter((o) => o.status !== "listo")
      .forEach((o) => o.items.forEach((i) => m.set(itemLabel(i), (m.get(itemLabel(i)) ?? 0) + i.quantity)));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [visible]);

  async function putInShowcase(slot: number, orderId: string | null) {
    setShowcase((prev) => prev.map((v, i) => (i === slot ? orderId : v)));
    try {
      await setShowcaseSlot(slot + 1, orderId);
    } catch {
      toast.error("No se pudo actualizar la vitrina.");
      void getShowcase().then(setShowcase).catch(() => {});
    }
  }

  const columns = (["pendiente", "preparando", "listo"] as const).map((status) => ({
    status,
    orders: byStatus[status],
    onAdvance: (status === "pendiente" ? "preparando" : status === "preparando" ? "listo" : "entregado") as "preparando" | "listo" | "entregado",
  }));

  return (
    <div className="mx-auto w-full max-w-[110rem] space-y-4 px-4 py-4 md:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="radiogroup" aria-label="Estación" className="bg-surface-container-high flex flex-wrap gap-1 rounded-2xl p-1">
          {STATIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={station === s.id}
              onClick={() => chooseStation(s.id)}
              className={`flex min-h-12 items-center gap-2 rounded-xl px-4 text-sm font-bold transition ${
                station === s.id ? "bg-primary text-on-primary shadow" : "text-on-surface-variant"
              }`}
            >
              <span className="material-symbols-outlined text-xl">{s.icon}</span>
              {s.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={toggleSound}
          aria-pressed={sound}
          className={`flex min-h-12 items-center gap-2 rounded-xl px-4 text-sm font-bold ${
            sound ? "bg-[#dff1e6] text-[#1d5a38]" : "bg-surface-container-high text-on-surface-variant"
          }`}
        >
          <span className="material-symbols-outlined text-xl">{sound ? "volume_up" : "volume_off"}</span>
          {sound ? "Sonido activado" : "Activar sonido"}
        </button>
      </div>

      <DemandPanel demand={demand} />
      <ShowcasePanel
        slots={slots}
        onPickup={(slot, order) => {
          void putInShowcase(slot, null);
          void advance(order, "entregado");
        }}
      />

      {/* En celular y tablet: pestañas con contador. En pantalla grande: tres columnas. */}
      <div role="tablist" aria-label="Estado de los pedidos" className="grid grid-cols-3 gap-2 lg:hidden">
        {columns.map(({ status, orders: list }) => {
          const cfg = STATUS[status];
          return (
            <button
              key={status}
              type="button"
              role="tab"
              aria-selected={tab === status}
              onClick={() => setTab(status)}
              className={`flex min-h-16 flex-col items-center justify-center rounded-2xl text-sm font-black transition ${
                tab === status ? `${cfg.solid} shadow-md` : `${cfg.soft}`
              }`}
            >
              <span className="flex items-center gap-1">
                <span className="material-symbols-outlined text-xl">{cfg.icon}</span>
                {cfg.title}
              </span>
              <span className="text-lg leading-none">{list.length}</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <span className="material-symbols-outlined text-outline animate-spin text-5xl">progress_activity</span>
        </div>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-3">
          {columns.map(({ status, orders: list, onAdvance }) => {
            const cfg = STATUS[status];
            return (
              <section key={status} className={`space-y-3 ${tab === status ? "" : "max-lg:hidden"}`}>
                <h2 className={`hidden items-center gap-2 rounded-2xl px-4 py-3 text-base font-black lg:flex ${cfg.solid}`}>
                  <span className="material-symbols-outlined text-2xl">{cfg.icon}</span>
                  {cfg.title}
                  <span className="ml-auto rounded-full bg-white/25 px-3 py-0.5 text-sm">{list.length}</span>
                </h2>
                <p className="text-on-surface-variant px-1 text-sm lg:text-xs">{cfg.hint}</p>
                {list.length === 0 ? (
                  <p className="text-on-surface-variant bg-surface-container-low rounded-2xl py-10 text-center text-sm font-bold">
                    {status === "pendiente" ? "No hay pedidos nuevos" : status === "preparando" ? "Nada en preparación" : "Ningún pedido listo"}
                  </p>
                ) : (
                  <div className="space-y-4">
                    {list.map((o) => (
                      <OrderCard
                        key={o.id}
                        order={o}
                        now={now}
                        // Delivery lo entrega el repartidor: cocina no lo retira.
                        onAdvance={o.status === "listo" && o.delivery_type === "delivery" ? null : () => void advance(o, onAdvance)}
                      />
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

// Paleta de estados alineada con la marca: rojo Corrales (nuevo), ámbar (en el fuego) y verde (listo).
const STATUS = {
  pendiente: {
    title: "Nuevos",
    icon: "notifications_active",
    hint: "Toca «Empezar» cuando comiences a prepararlo.",
    solid: "bg-[#e4002b] text-white",
    soft: "bg-[#fde7ea] text-[#9b0020]",
    border: "border-[#e4002b]",
    band: "bg-[#e4002b] text-white",
    label: "NUEVO",
  },
  preparando: {
    title: "Preparando",
    icon: "skillet",
    hint: "Toca «Marcar como listo» cuando esté terminado.",
    solid: "bg-[#f5a623] text-[#3a2400]",
    soft: "bg-[#fdf1d6] text-[#7a4b00]",
    border: "border-[#f5a623]",
    band: "bg-[#f5a623] text-[#3a2400]",
    label: "PREPARANDO",
  },
  listo: {
    title: "Listos",
    icon: "check_circle",
    hint: "Toca «Servido / retirado» cuando salga. Delivery lo cierra el repartidor.",
    solid: "bg-[#2e8b57] text-white",
    soft: "bg-[#dff1e6] text-[#1d5a38]",
    border: "border-[#2e8b57]",
    band: "bg-[#2e8b57] text-white",
    label: "LISTO",
  },
} as const;

const STEPS = ["Nuevo", "Preparando", "Listo"] as const;
const STEP_INDEX = { pendiente: 0, preparando: 1, listo: 2 } as const;

function OrderCard({ order, now, onAdvance }: { order: KitchenOrder; now: number; onAdvance: (() => void) | null }) {
  const cfg = STATUS[order.status];
  const mins = minutesSince(order.created_at, now);
  const waiting = order.status !== "listo";
  const late = waiting && mins >= 20;
  const warn = waiting && mins >= 10 && !late;
  const dest = DESTINATION[order.delivery_type];
  const where =
    order.delivery_type === "dine_in" && order.table_label ? `Mesa ${order.table_label}` : dest.label;
  const step = STEP_INDEX[order.status];

  return (
    <article className={`bg-surface-container-lowest overflow-hidden rounded-3xl border-4 shadow-sm ${late ? "border-[#2b2118]" : cfg.border}`}>
      {/* Franja con el estado, siempre visible */}
      <div className={`flex items-center justify-between px-5 py-2.5 ${cfg.band}`}>
        <span className="flex items-center gap-2 text-base font-black tracking-wider">
          <span className="material-symbols-outlined text-2xl">{cfg.icon}</span>
          {cfg.label}
        </span>
        <span className="flex items-center gap-1 text-sm font-black">
          <span className="material-symbols-outlined text-lg">timer</span>
          {mins} min{late && " · ¡TARDA!"}
          {warn && " · atento"}
        </span>
      </div>

      <div className="space-y-3 p-5">
        <header className="flex items-stretch gap-3">
          <p className="self-center text-4xl leading-none font-black">#{order.order_number}</p>
          <p
            className={`flex flex-1 items-center gap-2 rounded-2xl px-3 py-2 ${dest.cls}`}
            aria-label={`Destino: ${where}. ${dest.hint}`}
          >
            <span className="material-symbols-outlined text-3xl" aria-hidden="true">
              {dest.icon}
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-xl font-black uppercase">{where}</span>
              <span className="block text-xs font-bold opacity-90">{dest.hint}</span>
            </span>
          </p>
        </header>

        {/* Avance: Nuevo → Preparando → Listo */}
        <ol className="flex items-center" aria-label="Avance del pedido">
          {STEPS.map((label, i) => (
            <li key={label} className="flex flex-1 items-center last:flex-none">
              <span
                className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-black ${
                  i === step ? cfg.solid : i < step ? "bg-surface-container-high text-on-surface" : "text-outline"
                }`}
              >
                {i < step && <span className="material-symbols-outlined text-sm">check</span>}
                {label}
              </span>
              {i < STEPS.length - 1 && <span className={`mx-1 h-0.5 flex-1 ${i < step ? "bg-on-surface/40" : "bg-outline-variant"}`} />}
            </li>
          ))}
        </ol>

        <ul className="space-y-1.5 pt-1">
          {order.items.map((i) => (
            <li key={i.id} className="flex items-baseline gap-3 text-xl leading-snug font-bold">
              <span className="text-primary min-w-9 text-3xl font-black">{i.quantity}×</span>
              <span>
                {i.product_name}
                {i.variant_label && <span className="text-on-surface-variant font-semibold"> ({i.variant_label})</span>}
              </span>
            </li>
          ))}
        </ul>

        {order.customer_notes && (
          <p className="rounded-xl bg-[#fdf1d6] px-3 py-2 text-base font-bold text-[#7a4b00]">
            <span className="material-symbols-outlined mr-1 align-middle text-lg">edit_note</span>
            {order.customer_notes}
          </p>
        )}

        {onAdvance && (
          <button
            type="button"
            onClick={onAdvance}
            className={`flex min-h-16 w-full items-center justify-center gap-2 rounded-2xl text-lg font-black transition active:scale-[0.98] ${
              order.status === "pendiente" ? STATUS.preparando.solid : order.status === "preparando" ? STATUS.listo.solid : "bg-surface-container-high text-on-surface"
            }`}
          >
            <span className="material-symbols-outlined text-2xl">
              {order.status === "pendiente" ? "play_arrow" : order.status === "preparando" ? "check_circle" : "done_all"}
            </span>
            {order.status === "pendiente" ? "Empezar a preparar" : order.status === "preparando" ? "Marcar como listo" : "Servido / retirado"}
          </button>
        )}
      </div>
    </article>
  );
}

/** Cuántas unidades de cada plato debe cocina ahora: sirve para decidir cuánto poner al horno. */
function DemandPanel({ demand }: { demand: [string, number][] }) {
  return (
    <section aria-label="Platos por preparar" className="bg-surface-container-low space-y-2 rounded-2xl p-4">
      <h2 className="flex items-center gap-2 text-base font-black">
        <span className="material-symbols-outlined">outdoor_grill</span>
        Por preparar ahora
      </h2>
      {demand.length === 0 ? (
        <p className="text-on-surface-variant text-sm font-bold">Sin platos pendientes</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {demand.map(([label, qty]) => {
            return (
              <li key={label} className="bg-surface-container-lowest flex items-center gap-2 rounded-xl px-3 py-2 text-base font-bold">
                <span className="text-primary text-2xl font-black">{qty}×</span>
                {label}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** Vitrina de 5 espacios: los pedidos listos esperan aquí al mozo. Tocar uno = el mozo lo recogió. */
function ShowcasePanel({
  slots,
  onPickup,
}: {
  slots: (KitchenOrder | null)[];
  onPickup: (slot: number, order: KitchenOrder) => void;
}) {
  return (
    <section aria-label="Vitrina" className="bg-surface-container-low space-y-2 rounded-2xl p-4">
      <h2 className="flex items-center gap-2 text-base font-black">
        <span className="material-symbols-outlined">storefront</span>
        Vitrina · para el mozo ({slots.filter(Boolean).length}/5)
      </h2>
      <ul className="grid grid-cols-2 gap-2 md:grid-cols-5">
        {slots.map((o, i) => (
          <li key={i}>
            {o ? (
              <button
                type="button"
                onClick={() => onPickup(i, o)}
                aria-label={`Espacio ${i + 1}: pedido ${o.order_number}. Tocar cuando el mozo lo recoja`}
                className="flex min-h-24 w-full flex-col items-center justify-center rounded-xl bg-[#2e8b57] px-2 text-center text-white"
              >
                <span className="text-xl leading-tight font-black">
                  {o.delivery_type === "dine_in" && o.table_label ? `Mesa ${o.table_label}` : "Recojo"}
                </span>
                <span className="text-sm font-bold">#{o.order_number}</span>
                <span className="text-xs opacity-90">Tocar al recoger</span>
              </button>
            ) : (
              <div className="text-outline border-outline-variant flex min-h-24 w-full flex-col items-center justify-center rounded-xl border-2 border-dashed text-sm font-bold">
                <span className="text-xs opacity-70">{i + 1}</span>
                Libre
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
