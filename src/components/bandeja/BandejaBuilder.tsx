"use client";

import { Minus, Plus, RotateCcw, Rotate3d } from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { useCartStore } from "@/store/cart";
import type { Product } from "@/types/product";

import styles from "./bandeja.module.css";
import { TRAY_ITEMS, calcTrayTotal, maxQty, resolveItem, type ResolvedItem, type TrayItem } from "./catalog";
import { FoodDefs, FoodIcon } from "./foods";
import type { PlacedPiece as Placed } from "./Tray3D";

// WebGL solo existe en el cliente: se carga aparte y sin SSR.
const Tray3D = dynamic(() => import("./Tray3D"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center text-sm font-semibold text-neutral-500">
      Preparando tu bandeja…
    </div>
  ),
});

const LEAVE_MS = 280;

const formatPrice = (n: number) => `S/ ${n.toFixed(2)}`;

export function BandejaBuilder({ products }: { products: Product[] }) {
  const addToCart = useCartStore((st) => st.addItem);
  const openDrawer = useCartStore((st) => st.openDrawer);
  const [placed, setPlaced] = useState<Placed[]>([]);
  const dropAt = useRef(0);
  const [popId, setPopId] = useState<string | null>(null);
  const uid = useRef(0);
  const timers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const p of placed) if (!p.leaving) c[p.itemId] = (c[p.itemId] ?? 0) + 1;
    return c;
  }, [placed]);

  const resolved = useMemo(() => {
    const r: Record<string, ResolvedItem | null> = {};
    for (const item of TRAY_ITEMS) r[item.id] = resolveItem(item, products);
    return r;
  }, [products]);

  const total = calcTrayTotal(counts, resolved);
  const totalUnits = Object.values(counts).reduce((a, b) => a + b, 0);

  const later = useCallback((fn: () => void, ms: number) => {
    const t = setTimeout(() => {
      timers.current.delete(t);
      fn();
    }, ms);
    timers.current.add(t);
  }, []);

  const add = useCallback(
    (item: TrayItem) => {
      const limit = maxQty(item, resolved[item.id]);
      setPlaced((prev) => {
        const mine = prev.filter((p) => p.itemId === item.id);
        if (mine.length >= limit) return prev;
        const used = new Set(mine.map((p) => p.slot));
        const slot = item.slots.findIndex((_, i) => !used.has(i));
        if (slot === -1) return prev;
        uid.current += 1;
        return [...prev, { uid: uid.current, itemId: item.id, slot, leaving: false }];
      });
      dropAt.current = performance.now();
      setPopId(item.id);
      later(() => setPopId((cur) => (cur === item.id ? null : cur)), 320);
    },
    [later, resolved],
  );

  const remove = useCallback(
    (item: TrayItem) => {
      setPlaced((prev) => {
        const active = prev.filter((p) => p.itemId === item.id && !p.leaving);
        if (active.length === 0) return prev;
        const target = active.reduce((a, b) => (b.slot > a.slot ? b : a));
        later(() => setPlaced((cur) => cur.filter((p) => p.uid !== target.uid)), LEAVE_MS);
        return prev.map((p) => (p.uid === target.uid ? { ...p, leaving: true } : p));
      });
    },
    [later],
  );

  const reset = useCallback(() => {
    setPlaced((prev) => prev.map((p) => ({ ...p, leaving: true })));
    later(() => setPlaced([]), LEAVE_MS);
  }, [later]);

  const sendToCart = () => {
    let lines = 0;
    for (const item of TRAY_ITEMS) {
      const qty = counts[item.id] ?? 0;
      const r = resolved[item.id];
      if (qty > 0 && r) {
        addToCart(r.product, r.variant, {}, qty);
        lines += 1;
      }
    }
    const free = TRAY_ITEMS.filter((i) => !i.productName && counts[i.id])
      .map((i) => i.name)
      .join(", ");
    if (lines === 0) return;
    openDrawer();
    toast.success("Bandeja agregada al carrito", {
      description: free ? `Las cremas (${free}) no se cobran ni se envían con el pedido: pídelas al confirmar.` : undefined,
    });
  };

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-6 pb-28 md:py-12 lg:pb-12">
      {/* Gradientes globales (ids únicos en toda la página) */}
      <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
        <FoodDefs />
      </svg>

      <header className="mb-6 text-center md:mb-10">
        <p className="text-sm font-semibold tracking-widest text-primary uppercase">Nuevo</p>
        <h1 className="font-[family-name:var(--font-barlow,inherit)] text-4xl font-extrabold md:text-5xl">
          Arma tu bandeja
        </h1>
        <p className="text-muted-foreground mt-2 text-base md:text-lg">
          Elige tus piezas y míralas caer en la bandeja.
        </p>
      </header>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1.25fr_1fr] lg:gap-10">
        {/* ── Escenario 3D ── */}
        <div className="min-w-0 lg:sticky lg:top-24">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-3xl bg-[#b98a5c] shadow-lg ring-1 ring-black/5 md:aspect-[16/11]">
            <Tray3D placed={placed} dropAt={dropAt} />
            <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-center">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/85 px-3 py-1 text-xs font-semibold text-neutral-700 backdrop-blur">
                <Rotate3d className="size-3.5" /> Arrastra para girar · pellizca para acercar
              </span>
            </div>
            {totalUnits === 0 && (
              <p className={`${styles.hint} pointer-events-none absolute inset-x-0 bottom-4 text-center`}>
                <span className="rounded-full bg-white/90 px-4 py-1.5 text-sm font-bold text-[#b0001f] shadow">
                Tu bandeja está vacía · agrega algo del menú
              </span></p>
            )}
          </div>

          {/* Escritorio: resumen bajo la bandeja */}
          <div className="mt-6 hidden items-center justify-between rounded-2xl border bg-white p-4 shadow-sm lg:flex">
            <div>
              <p className="text-muted-foreground text-sm">
                {totalUnits} {totalUnits === 1 ? "producto" : "productos"}
              </p>
              <p className="text-2xl font-extrabold tabular-nums">{formatPrice(total)}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={reset}
                disabled={totalUnits === 0}
                className="text-muted-foreground hover:bg-muted inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition disabled:opacity-40"
              >
                <RotateCcw className="size-4" /> <span className="max-sm:sr-only">Vaciar</span>
              </button>
              <button
                type="button"
                onClick={sendToCart}
                disabled={totalUnits === 0}
                className="bg-primary text-primary-foreground inline-flex h-11 items-center rounded-full px-6 text-sm font-bold transition hover:brightness-110 active:scale-95 disabled:opacity-40"
              >
                Agregar al carrito
              </button>
            </div>
          </div>
        </div>

        {/* Celular: barra fija sobre la navegación inferior */}
        <div className="fixed inset-x-0 bottom-[72px] z-[90] border-t bg-white/95 px-4 py-2.5 shadow-[0_-4px_16px_rgba(0,0,0,0.08)] backdrop-blur lg:hidden">
          <div className="mx-auto flex max-w-6xl items-center justify-between">
            <div>
              <p className="text-muted-foreground text-sm">
                {totalUnits} {totalUnits === 1 ? "producto" : "productos"}
              </p>
              <p className="text-2xl font-extrabold tabular-nums">{formatPrice(total)}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={reset}
                disabled={totalUnits === 0}
                className="text-muted-foreground hover:bg-muted inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition disabled:opacity-40"
              >
                <RotateCcw className="size-4" /> <span className="max-sm:sr-only">Vaciar</span>
              </button>
              <button
                type="button"
                onClick={sendToCart}
                disabled={totalUnits === 0}
                className="bg-primary text-primary-foreground inline-flex h-11 items-center rounded-full px-6 text-sm font-bold transition hover:brightness-110 active:scale-95 disabled:opacity-40"
              >
                Agregar al carrito
              </button>
            </div>
          </div>
        </div>

        {/* ── Selector ── */}
        <ul className="grid min-w-0 grid-cols-1 gap-3">
          {TRAY_ITEMS.map((item) => {
            const qty = counts[item.id] ?? 0;
            const r = resolved[item.id];
            const unavailable = !!item.productName && !r;
            const full = qty >= maxQty(item, r);
            const label = r?.variant.label;
            return (
              <li
                key={item.id}
                className={`flex items-center gap-3 rounded-2xl border bg-white p-3 shadow-sm transition ${qty > 0 ? "border-primary/60 ring-primary/20 ring-2" : ""} ${unavailable ? "opacity-50" : ""}`}
              >
                <div className="bg-muted size-16 shrink-0 rounded-xl p-1.5">
                  <FoodIcon item={item} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{item.name}</p>
                  <p className="text-muted-foreground truncate text-sm">
                    {item.description}
                    {label ? ` · ${label}` : ""}
                  </p>
                  <p className="text-sm font-semibold tabular-nums">
                    {unavailable ? "No disponible" : r ? formatPrice(r.variant.price) : "Sin costo"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => remove(item)}
                    disabled={qty === 0}
                    aria-label={`Quitar ${item.name}`}
                    className="hover:bg-muted flex size-11 items-center justify-center rounded-full border transition active:scale-90 disabled:opacity-30"
                  >
                    <Minus className="size-4" />
                  </button>
                  <span
                    className={`w-6 text-center font-bold tabular-nums ${popId === item.id ? styles.pop : ""}`}
                    aria-live="polite"
                  >
                    {qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => add(item)}
                    disabled={full}
                    aria-label={`Agregar ${item.name}`}
                    className="bg-primary text-primary-foreground flex size-11 items-center justify-center rounded-full transition hover:brightness-110 active:scale-90 disabled:opacity-30"
                  >
                    <Plus className="size-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
