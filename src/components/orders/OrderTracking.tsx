"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import type { TableOrderStatus } from "@/app/api/mesa/pedidos/route";
import { type OrderFlow, OrderStatusCard } from "@/components/mesa/TableOrdersStatus";
import { useLiveDriver } from "@/lib/live-driver";
import type { LatLng } from "@/lib/maps";

import { RouteMap } from "./RouteMap";
import { WalletPayment, type WalletStatus } from "./WalletPayment";

type WebOrder = TableOrderStatus & {
  delivery_type: "delivery" | "pickup";
  driver: LatLng | null;
  destination: LatLng | null;
  deliveryCode: string | null;
  /** Solo mientras espera completar el pago con billetera. */
  wallet: WalletStatus | null;
};

const REFRESH_MS = 10_000;
const FAST_REFRESH_MS = 3_000;

const RECEIVED = { key: "pendiente", label: "Recibido", icon: "receipt_long" };
const COOKING = { key: "preparando", label: "En preparación", icon: "skillet" };

const FLOWS: Record<WebOrder["delivery_type"], OrderFlow> = {
  delivery: {
    steps: [
      RECEIVED,
      COOKING,
      { key: "en_camino", label: "En camino", icon: "two_wheeler" },
      { key: "entregado", label: "Entregado", icon: "home" },
    ],
    index: {
      pendiente: 0,
      preparando: 1,
      listo: 1,
      en_camino: 2,
      entregado: 3,
      cancelado: -1,
    },
    message: {
      pendiente: "Recibimos tu pedido.",
      preparando: "Estamos preparando tu pedido.",
      listo: "Tu pedido está listo y esperando al repartidor.",
      en_camino: "Tu pedido va en camino.",
      entregado: "Pedido entregado. ¡Buen provecho!",
      cancelado: "Este pedido fue cancelado. Si tienes dudas, llámanos.",
    },
  },
  pickup: {
    steps: [
      RECEIVED,
      COOKING,
      { key: "listo", label: "Listo", icon: "shopping_bag" },
      { key: "entregado", label: "Entregado", icon: "restaurant" },
    ],
    index: {
      pendiente: 0,
      preparando: 1,
      listo: 2,
      en_camino: 2,
      entregado: 3,
      cancelado: -1,
    },
    message: {
      pendiente: "Recibimos tu pedido.",
      preparando: "Estamos preparando tu pedido.",
      listo: "¡Tu pedido está listo para recoger!",
      en_camino: "¡Tu pedido está listo para recoger!",
      entregado: "Pedido entregado. ¡Buen provecho!",
      cancelado: "Este pedido fue cancelado. Si tienes dudas, llámanos.",
    },
  },
};

/** Estado de un pedido de delivery o recojo (se consulta cada 10 s; cada 3 s en camino o por pagar). */
export function OrderTracking({ orderId }: { orderId: string }) {
  const [order, setOrder] = useState<WebOrder | null>(null);
  const [failed, setFailed] = useState(false);
  const onRoad = order?.status === "en_camino";
  const live = useLiveDriver(orderId, onRoad);
  const refreshMs = onRoad || order?.wallet ? FAST_REFRESH_MS : REFRESH_MS;

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/pedido?id=${encodeURIComponent(orderId)}`, {
          cache: "no-store",
        });
        if (!res.ok) throw new Error();
        setOrder(((await res.json()) as { order: WebOrder }).order);
        setFailed(false);
      } catch {
        setFailed(true);
      }
    }
    void load();
    const timer = setInterval(() => void load(), refreshMs);
    return () => clearInterval(timer);
  }, [orderId, refreshMs]);

  return (
    <div className="mx-auto max-w-xl px-4 py-8">
      <h1 className="text-on-surface mb-6 text-3xl font-black tracking-tighter">Mi pedido</h1>
      {failed && (
        <p className="mb-4 rounded-xl bg-[#fdf1d6] px-4 py-3 text-sm font-bold text-[#7a4b00]">
          No pudimos consultar el estado. Volveremos a intentarlo.
        </p>
      )}
      {order ? (
        <>
          {order.wallet && <WalletPayment orderId={orderId} payment={order.wallet} />}
          {order.deliveryCode && !order.wallet && (
            <div className="border-primary mb-4 rounded-3xl border-2 bg-white p-4 text-center">
              <p className="text-on-surface-variant text-xs font-bold tracking-widest uppercase">
                Tu código de entrega
              </p>
              <p className="text-primary text-4xl font-black tracking-[0.4em]">
                {order.deliveryCode}
              </p>
              <p className="text-on-surface-variant text-sm">
                Díselo al repartidor solo cuando recibas tu pedido.
              </p>
            </div>
          )}
          <ul>
            <OrderStatusCard order={order} flow={FLOWS[order.delivery_type]} />
          </ul>
          {order.driver ? (
            <div className="mt-4">
              <RouteMap driver={live ?? order.driver} destination={order.destination} />
            </div>
          ) : (
            order.status === "en_camino" && (
              <p className="text-on-surface-variant mt-4 text-center text-sm">
                Aún no recibimos la ubicación del repartidor.
              </p>
            )
          )}
        </>
      ) : (
        !failed && (
          <p className="text-on-surface-variant py-16 text-center font-bold">
            Consultando tu pedido…
          </p>
        )
      )}
      <Link href="/" className="text-primary mt-8 block text-center font-bold underline">
        Volver al inicio
      </Link>
    </div>
  );
}
