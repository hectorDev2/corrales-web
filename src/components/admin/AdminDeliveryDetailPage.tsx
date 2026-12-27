"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { RouteMap } from "@/components/orders/RouteMap";
import { type DeliveryDetail, getDeliveryDetail } from "@/lib/api/delivery-detail";
import { useLiveDriver } from "@/lib/live-driver";
import { coordsFromUrl, googleDirectionsUrl } from "@/lib/maps";
import { formatDuration } from "@/lib/orders/duration";

import { PAGE_CONTAINER, PageHeader } from "./PageHeader";

const STATUS_LABEL: Record<string, string> = {
  pendiente: "Por aceptar",
  preparando: "Preparando",
  listo: "Listo",
  en_camino: "En camino",
  entregado: "Entregado",
  cancelado: "Cancelado",
};

const time = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleString("es-PE", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })
    : "Sin registro";

export function AdminDeliveryDetailPage({ id }: { id: string }) {
  // undefined = cargando, null = no existe.
  const [order, setOrder] = useState<DeliveryDetail | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  // Sigue a la moto de cerca mientras el pedido está en la calle.
  const moving = order?.status === "en_camino";
  const live = useLiveDriver(id, moving);
  const refreshMs = moving ? 3_000 : 15_000;

  useEffect(() => {
    let active = true;
    const load = () =>
      getDeliveryDetail(id).then(
        (data) => {
          if (!active) return;
          setOrder(data);
          setFailed(false);
        },
        () => active && setFailed(true),
      );
    void load();
    const poll = setInterval(load, refreshMs);
    return () => {
      active = false;
      clearInterval(poll);
    };
  }, [id, refreshMs]);

  if (!order) {
    return (
      <div className={PAGE_CONTAINER}>
        <p role="status" className="text-on-surface-variant py-16 text-center text-sm font-bold">
          {failed ? "No se pudo cargar el pedido." : order === null ? "Pedido no encontrado." : "Cargando…"}
        </p>
      </div>
    );
  }

  const destination = coordsFromUrl(order.customer_location_url);
  const last = live ?? order.trail.at(-1);
  const center = last ?? destination;
  const total = formatDuration(order.created_at, order.delivered_at);
  const onRoad = formatDuration(order.dispatched_at, order.delivered_at);

  const facts = [
    ["Pedido creado", time(order.created_at)],
    ["Salió a reparto", time(order.dispatched_at)],
    ["Entregado", time(order.delivered_at)],
    ["Tiempo en camino", onRoad ?? "Sin registro"],
    ["Tiempo total", total ?? "Sin registro"],
  ];

  return (
    <div className={PAGE_CONTAINER}>
      <PageHeader
        eyebrow="Delivery"
        title={`Pedido #${order.order_number}`}
        stat={{ label: "Estado", value: STATUS_LABEL[order.status] ?? order.status }}
        actions={
          <Link href="/admin/delivery" className="text-primary text-sm font-bold">
            ← Volver
          </Link>
        }
      />

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className="space-y-3">
          {center ? (
            <RouteMap
              driver={center}
              destination={destination}
              // En camino, la misma ruta por calles que ven cliente y repartidor; luego, el recorrido real.
              trail={moving ? undefined : order.trail}
              showDriver={Boolean(last)}
            />
          ) : (
            <p className="bg-surface-container-low text-on-surface-variant rounded-2xl p-6 text-center text-sm font-bold">
              Este pedido no tiene ubicación en el mapa.
            </p>
          )}
          {order.trail.length === 0 && (
            <p className="text-on-surface-variant text-xs">
              Sin recorrido registrado. Se guarda mientras el repartidor tiene su pantalla abierta.
            </p>
          )}
          <p className="text-on-surface text-sm font-bold">{order.customer_address ?? "Sin dirección"}</p>
          {(destination || order.customer_address) && (
            <a
              href={googleDirectionsUrl(
                destination ? `${destination.lat},${destination.lng}` : (order.customer_address as string),
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="text-secondary text-sm font-bold hover:underline"
            >
              Abrir en Google Maps
            </a>
          )}
        </section>

        <div className="space-y-4">
          <dl className="bg-surface-container-lowest space-y-2 rounded-3xl p-4 text-sm shadow-sm">
            {facts.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-3">
                <dt className="text-on-surface-variant">{label}</dt>
                <dd className="text-on-surface text-right font-bold">{value}</dd>
              </div>
            ))}
          </dl>

          <div className="bg-surface-container-lowest space-y-1 rounded-3xl p-4 text-sm shadow-sm">
            <p className="text-on-surface-variant text-xs font-black tracking-widest uppercase">Repartidor</p>
            <p className="text-on-surface font-black">{order.rider?.full_name ?? "Sin asignar"}</p>
            {order.rider?.phone && <a href={`tel:${order.rider.phone}`} className="text-secondary font-bold">{order.rider.phone}</a>}
          </div>

          <div className="bg-surface-container-lowest space-y-2 rounded-3xl p-4 text-sm shadow-sm">
            <p className="text-on-surface-variant text-xs font-black tracking-widest uppercase">Pedido</p>
            <p className="text-on-surface font-black">
              {order.customer_name} · {order.customer_phone}
            </p>
            <ul className="space-y-1">
              {order.items.map((item) => (
                <li key={item.id}>
                  {item.quantity} × {item.product_name}
                  {item.variant_label ? ` · ${item.variant_label}` : ""}
                </li>
              ))}
            </ul>
            {order.customer_notes && <p className="text-on-surface-variant italic">“{order.customer_notes}”</p>}
            <p className="text-primary text-right text-lg font-black">S/ {Number(order.total).toFixed(2)}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
