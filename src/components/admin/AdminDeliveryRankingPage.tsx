"use client";

import { useEffect, useState } from "react";

import { DateRangePicker } from "@/components/ui/date-range-picker";
import { getOrderHistory } from "@/lib/api/admin";
import { addDaysISO, todayISO } from "@/lib/dates";
import { type DeliveryRank, rankDeliveries } from "@/lib/orders/ranking";

import { PAGE_CONTAINER, PageHeader } from "./PageHeader";

export function AdminDeliveryRankingPage() {
  const [range, setRange] = useState(() => ({ from: addDaysISO(todayISO(), -6), to: todayISO() }));
  const [result, setResult] = useState<{ key: string; ranking: DeliveryRank[] | null } | null>(null);
  const { from, to } = range;
  const key = `${from}_${to}`;

  useEffect(() => {
    let active = true;
    getOrderHistory(from, to, ["entregado"]).then(
      (orders) => active && setResult({ key, ranking: rankDeliveries(orders) }),
      () => active && setResult({ key, ranking: null }),
    );
    return () => {
      active = false;
    };
  }, [from, to, key]);

  const loading = result?.key !== key;

  return (
    <div className={PAGE_CONTAINER}>
      <PageHeader eyebrow="Delivery" title="Ranking de entregas" help="Pedidos entregados por cada repartidor en el periodo elegido." />
      <DateRangePicker value={range} onChange={setRange} label="Período" />

      {loading ? (
        <p role="status" className="text-on-surface-variant py-16 text-center text-sm font-bold">Cargando…</p>
      ) : !result.ranking ? (
        <p role="alert" className="text-error py-16 text-center text-sm font-bold">No se pudo cargar el ranking. Recarga la página.</p>
      ) : result.ranking.length === 0 ? (
        <p className="text-on-surface-variant py-16 text-center text-sm font-bold">Sin entregas en este periodo</p>
      ) : (
        <ol className="space-y-2">
          {result.ranking.map((rider, i) => (
            <li key={rider.id} className="bg-surface-container-lowest flex items-center gap-4 rounded-2xl p-4 shadow-sm">
              <span className="text-primary w-8 text-center text-xl font-black">{i + 1}</span>
              <span className="text-on-surface min-w-0 flex-1 truncate font-black">{rider.name}</span>
              <span className="text-on-surface-variant text-sm font-bold">S/ {rider.total.toFixed(2)}</span>
              <span className="bg-surface-container-high rounded-xl px-3 py-1 text-sm font-black">
                {rider.deliveries} {rider.deliveries === 1 ? "entrega" : "entregas"}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
