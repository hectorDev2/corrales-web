"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

import { useTableSession } from "@/store/table-session";

const noopSubscribe = () => () => {};

/** Franja visible en toda la web pública mientras el cliente está vinculado a una mesa. */
export function TableBanner() {
  // Evita desajuste de hidratación: el estado persistido solo existe en el cliente.
  const mounted = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const table = useTableSession((s) => s.table);
  const clearTable = useTableSession((s) => s.clearTable);
  const orderCount = useTableSession((s) => s.orders.length);

  if (!mounted || !table) return null;

  return (
    <div className="bg-primary text-on-primary flex items-center justify-center gap-3 px-4 py-2 text-xs font-bold">
      <span className="material-symbols-outlined text-base" aria-hidden="true">
        table_restaurant
      </span>
      <span>
        Pidiendo desde la Mesa {table.label} · {table.zone}
      </span>
      {orderCount > 0 && (
        <Link
          href="/mesa/mis-pedidos"
          className="flex items-center gap-1 rounded-full bg-white/20 px-3 py-1 hover:bg-white/30"
        >
          <span className="material-symbols-outlined text-base" aria-hidden="true">
            receipt_long
          </span>
          Mis pedidos ({orderCount})
        </Link>
      )}
      <button type="button" onClick={clearTable} className="underline underline-offset-2">
        Salir
      </button>
    </div>
  );
}
