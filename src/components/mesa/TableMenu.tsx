"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { toast } from "sonner";

import { needsOptionChoice } from "@/lib/menu/options";
import { useCartStore } from "@/store/cart";
import type { Product } from "@/types/product";

const noopSubscribe = () => () => {};

/** Carta simplificada para pedidos por QR: sin fotos, por pestañas, fondo negro. */
export function TableMenu({ products, categories }: { products: Product[]; categories: string[] }) {
  const router = useRouter();
  const mounted = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const tabs = categories.filter((c) => products.some((p) => p.category === c));
  const [active, setActive] = useState(tabs[0]);
  const addItem = useCartStore((s) => s.addItem);
  const items = useCartStore((s) => s.items);
  const count = useCartStore((s) => s.totalItems());
  const total = useCartStore((s) => s.total());

  const list = products.filter((p) => p.category === active);

  function add(p: Product) {
    const variant = p.variants[0];
    if (needsOptionChoice(p)) return router.push(`/producto/${p.id}`);
    if (!variant) return;
    addItem(p, variant);
    toast.success(`${p.name} agregado`);
  }

  return (
    <div className="min-h-screen bg-black pb-28 text-white">
      <div className="sticky top-0 z-30 border-b border-white/10 bg-black/95 backdrop-blur">
        <div role="tablist" aria-label="Categorías" className="flex gap-2 overflow-x-auto px-4 py-3">
          {tabs.map((c) => (
            <button
              key={c}
              type="button"
              role="tab"
              aria-selected={active === c}
              onClick={() => setActive(c)}
              className={`min-h-11 shrink-0 rounded-full px-5 text-sm font-black whitespace-nowrap transition ${
                active === c ? "bg-primary text-white" : "bg-white/10 text-white/70"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      <ul className="mx-auto max-w-2xl divide-y divide-white/10 px-4">
        {list.map((p) => {
          const variant = p.variants[0];
          const soldOut = !variant || variant.stock <= 0;
          const qty = mounted
            ? items.filter((i) => i.product.id === p.id).reduce((n, i) => n + i.quantity, 0)
            : 0;
          return (
            <li key={p.id} className="flex items-center gap-3 py-4">
              <div className="min-w-0 flex-1">
                <h2 className="text-base leading-tight font-black">{p.name}</h2>
                {p.description && <p className="mt-1 line-clamp-2 text-xs text-white/60">{p.description}</p>}
                <p className="text-primary mt-1 font-black">S/ {(variant?.price ?? 0).toFixed(2)}</p>
              </div>
              <button
                type="button"
                disabled={soldOut && !needsOptionChoice(p)}
                onClick={() => add(p)}
                aria-label={`Agregar ${p.name}`}
                className="bg-primary relative flex size-11 shrink-0 items-center justify-center rounded-full text-white active:scale-95 disabled:opacity-40"
              >
                <span className="material-symbols-outlined">{soldOut && !needsOptionChoice(p) ? "block" : "add"}</span>
                {qty > 0 && (
                  <span className="absolute -top-1 -right-1 rounded-full bg-white px-1.5 text-xs font-black text-black">
                    {qty}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      {mounted && count > 0 && (
        <Link
          href="/checkout"
          className="bg-primary fixed inset-x-4 bottom-4 z-40 mx-auto flex max-w-2xl items-center justify-between rounded-2xl px-5 py-4 font-black text-white shadow-lg"
        >
          <span>Ver mi pedido ({count})</span>
          <span>S/ {total.toFixed(2)}</span>
        </Link>
      )}
    </div>
  );
}
