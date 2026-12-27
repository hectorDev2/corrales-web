"use client";

import Link from "next/link";
import { useEffect } from "react";
import { createPortal } from "react-dom";

import { useDeliveryFee } from "@/lib/delivery-fee";
import { useCartStore } from "@/store/cart";
import { useTableSession } from "@/store/table-session";

import { CartItemRow } from "./CartItemRow";

export function CartDrawer() {
  const { isOpen, closeDrawer, clearCart, items, subtotal, total, deliveryCost } = useCartStore();
  const tableSession = useTableSession((s) => s.table);
  useDeliveryFee(isOpen && !tableSession);

  useEffect(() => {
    document.body.style.overflow = isOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && closeDrawer();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [closeDrawer]);

  if (!isOpen || typeof document === "undefined") return null;

  const isEmpty = items.length === 0;

  return createPortal(
    <>
      <div
        className="fixed inset-0 z-[120] bg-black/40 backdrop-blur-sm"
        onClick={closeDrawer}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Tu pedido"
        className="fixed top-0 right-0 z-[130] flex h-full w-full max-w-none flex-col overflow-hidden bg-[#f4f4f4] shadow-2xl"
      >
        <header className="bg-primary relative grid min-h-16 shrink-0 grid-cols-[3rem_1fr_3rem] items-center px-3 text-white sm:min-h-18">
          <button
            onClick={closeDrawer}
            aria-label="Cerrar carrito"
            className="flex size-11 items-center justify-center rounded-full transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <span className="material-symbols-outlined text-[30px]" aria-hidden="true">
              arrow_back
            </span>
          </button>
          <h2 className="text-center text-xl font-black tracking-tight">Carrito</h2>
          <span aria-hidden="true" />
        </header>

        <div className="flex-1 overflow-y-auto overscroll-contain px-3 py-4 sm:px-6">
          {isEmpty ? (
            <div className="flex min-h-full flex-col items-center justify-center py-12 text-center">
              <div className="mb-4 flex size-24 items-center justify-center rounded-full bg-white">
                <span
                  className="material-symbols-outlined text-5xl text-[#d1d5db]"
                  aria-hidden="true"
                >
                  shopping_basket
                </span>
              </div>
              <h3 className="text-lg font-bold text-[#111111]">Tu carrito está vacío</h3>
              <p className="text-on-surface-variant mt-2 max-w-[230px] text-sm">
                ¡Parece que aún no has elegido tu banquete de hoy!
              </p>
              <Link
                href="/menu"
                onClick={closeDrawer}
                className="bg-primary mt-6 rounded-xl px-6 py-3 font-bold text-white transition-transform active:scale-95"
              >
                Explorar la carta
              </Link>
            </div>
          ) : (
            <div className="mx-auto w-full max-w-[1100px] space-y-4 pb-24 lg:pb-0">
              <button
                type="button"
                onClick={clearCart}
                aria-label="Vaciar carrito"
                className="text-primary focus-visible:outline-primary flex min-h-11 items-center gap-2 px-2 font-bold transition-opacity hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                  delete
                </span>
                Vaciar carrito
              </button>

              <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_366px] lg:gap-8">
                <div className="space-y-4">
                  {items.map((item, index) => (
                    <CartItemRow key={`${item.key}:${index}`} item={item} />
                  ))}
                </div>

                <div className="space-y-4 lg:sticky lg:top-0">
                  <section
                    aria-label="Resumen de pedido"
                    className="rounded-xl bg-white px-6 py-6 shadow-sm"
                  >
                    <h3 className="border-b border-[#e5e5e5] pb-3 text-xl font-black text-[#111111]">
                      Resumen de Pedido
                    </h3>
                    <div className="space-y-2 pt-4 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#111111]">Subtotal</span>
                        <span className="font-medium text-[#111111]">
                          S/ {subtotal().toFixed(2)}
                        </span>
                      </div>
                      {!tableSession && (
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-[#111111]">Delivery</span>
                          <span className="font-medium text-[#111111]">
                            {deliveryCost === null ? "Según tu ubicación" : `S/ ${deliveryCost.toFixed(2)}`}
                          </span>
                        </div>
                      )}
                      <div className="flex items-center justify-between border-t border-[#e5e5e5] pt-4">
                        <span className="text-lg font-black text-[#111111]">Total</span>
                        <span className="text-xl font-black text-[#111111]">
                          S/ {total().toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <div className="fixed inset-x-0 bottom-0 z-10 border-t border-[#e5e5e5] bg-white px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-6px_18px_rgba(0,0,0,0.06)] lg:static lg:border-0 lg:px-0 lg:pt-8 lg:pb-0 lg:shadow-none">
                      <Link
                        href="/checkout"
                        onClick={closeDrawer}
                        className="bg-primary mx-auto flex h-12 w-full items-center justify-center rounded-xl font-bold text-white transition-transform active:scale-[0.98] lg:w-44"
                      >
                        Ir a pagar
                      </Link>
                    </div>
                  </section>

                  <Link
                    href="/menu"
                    onClick={closeDrawer}
                    className="text-primary flex min-h-12 w-full items-center justify-center font-bold underline-offset-4 transition-opacity hover:underline hover:opacity-80"
                  >
                    Seguir comprando
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>
      </aside>
    </>,
    document.body,
  );
}
