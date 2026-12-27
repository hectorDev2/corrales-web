"use client";

import Image from "next/image";

import { useCartStore } from "@/store/cart";
import { useTableSession } from "@/store/table-session";

export function OrderSummary() {
  const { items, subtotal, total, deliveryCost, deliveryProblem, removeItem } = useCartStore();
  const isTable = useTableSession((s) => s.table !== null);

  return (
    <div className="bg-white p-8 rounded-[2rem] shadow-card">
      <h2 className="text-2xl font-black tracking-tighter mb-6 flex items-center justify-between">
        Tu Pedido
        <span className="text-sm font-bold bg-[#e5e7eb] text-[#111827] px-3 py-1 rounded-full">
          {items.reduce((sum, i) => sum + i.quantity, 0)} items
        </span>
      </h2>

      {/* Item list */}
      <div className="space-y-4 mb-8">
        {items.map(({ key, product, variant, quantity }) => (
          <div key={key} className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl overflow-hidden shrink-0 relative">
              <Image
                src={product.image.src}
                alt={product.image.alt}
                fill
                className="object-cover"
                sizes="64px"
              />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-bold text-on-surface truncate">
                {quantity}x {product.name}
                {variant.label && (
                  <span className="font-normal text-on-surface-variant"> ({variant.label})</span>
                )}
              </p>
              <p className="text-xs text-on-surface-variant truncate">
                {product.description}
              </p>
            </div>
            <p className="font-bold text-primary shrink-0">
              S/ {(variant.price * quantity).toFixed(2)}
            </p>
            <button
              type="button"
              onClick={() => removeItem(key)}
              aria-label={`Eliminar ${product.name}`}
              className="text-on-surface-variant hover:text-primary flex size-8 shrink-0 items-center justify-center rounded-full transition-colors"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                delete
              </span>
            </button>
          </div>
        ))}
      </div>

      {/* Totals */}
      <div className="space-y-3 py-6 border-t border-dashed border-outline-variant">
        <div className="flex justify-between text-on-surface-variant">
          <span>Subtotal</span>
          <span>S/ {subtotal().toFixed(2)}</span>
        </div>
        {!isTable && (
          <div className="flex justify-between text-on-surface-variant">
            <span>Delivery</span>
            <span>
              {deliveryCost === null ? "Según tu ubicación" : `S/ ${deliveryCost.toFixed(2)}`}
            </span>
          </div>
        )}
        {!isTable && deliveryProblem && (
          <p role="status" className="rounded-xl bg-[#fdf1d6] px-4 py-3 text-sm font-bold text-[#7a4b00]">
            {deliveryProblem}
          </p>
        )}
        <div className="flex justify-between text-xl font-black text-on-surface pt-2">
          <span>Total</span>
          <span className="text-primary">S/ {total().toFixed(2)}</span>
        </div>
      </div>
    </div>
  );
}
