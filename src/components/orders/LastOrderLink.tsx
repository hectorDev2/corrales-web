"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";

import { useLastOrder } from "@/store/last-order";

const MAX_AGE_MS = 12 * 3600 * 1000;
const noopSubscribe = () => () => {};

export function LastOrderLink() {
  const pathname = usePathname();
  const { orderId, savedAt } = useLastOrder();
  const visible = useSyncExternalStore(
    noopSubscribe,
    () => Date.now() - savedAt < MAX_AGE_MS,
    () => false,
  );

  if (!visible || !orderId || /^\/(pedido|checkout|mesa)/.test(pathname)) return null;

  return (
    <Link
      href={`/pedido/${orderId}`}
      className="bg-primary text-on-primary fixed bottom-24 left-4 z-40 flex items-center gap-2 rounded-full px-4 py-3 text-sm font-bold shadow-lg md:bottom-6"
    >
      <span className="material-symbols-outlined text-xl" aria-hidden="true">
        two_wheeler
      </span>
      Ver mi pedido
    </Link>
  );
}
