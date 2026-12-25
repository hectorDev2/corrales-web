"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import {
  assignDelivery,
  getActiveOrders,
  getDeliveryProfiles,
  updateOrderStatus,
} from "@/lib/api/admin";
import { CHANNELS, countByChannel, orderChannel, type SalesChannel } from "@/lib/orders/channel";
import { supabase } from "@/lib/supabase";
import type { AdminOrder, AdminOrderStatus, DeliveryProfile } from "@/types/admin";

import { AdminOrderCard } from "./AdminOrderCard";
import { ChannelTabs } from "./ChannelTabs";
import { PAGE_CONTAINER, PageHeader } from "./PageHeader";
import { PushNotificationBanner } from "./PushNotificationBanner";

export function AdminPage({ scope = "local" }: { scope?: "local" | "delivery" }) {
  const isDelivery = scope === "delivery";
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [deliveryProfiles, setDeliveryProfiles] = useState<DeliveryProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [channel, setChannel] = useState<SalesChannel>("mesa");

  async function fetchOrders() {
    try {
      const data = await getActiveOrders();
      setOrders(data);
    } catch {
      toast.error("Error al cargar los pedidos.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchOrders();
    getDeliveryProfiles().then(setDeliveryProfiles).catch(() => {});

    // Suscripción en tiempo real
    const channel = supabase
      .channel("orders-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        () => fetchOrders(),
      )
      // Al conectar (o reconectar) se recarga: los cambios previos no llegan por el canal.
      .subscribe((status) => {
        if (status === "SUBSCRIBED") void fetchOrders();
      });

    return () => { supabase.removeChannel(channel); };
  }, []);

  async function handleAdvance(id: string, next: AdminOrderStatus) {
    try {
      await updateOrderStatus(id, next);
      await fetchOrders();
    } catch {
      toast.error("No se pudo actualizar el pedido.");
    }
  }

  async function handleAssign(orderId: string, deliveryUserId: string) {
    try {
      await assignDelivery(orderId, deliveryUserId);
      await fetchOrders();
      toast.success("Delivery asignado correctamente.");
    } catch {
      toast.error("No se pudo asignar el delivery.");
    }
  }

  async function handleCancel(id: string) {
    try {
      await updateOrderStatus(id, "cancelado");
      await fetchOrders();
    } catch {
      toast.error("No se pudo cancelar el pedido.");
    }
  }

  const activeOrders = orders.filter(
    (o) => o.status !== "entregado" && o.status !== "cancelado",
  );
  const channelCounts = countByChannel(activeOrders);
  const scopeOrders = activeOrders.filter((o) => (orderChannel(o) === "delivery") === isDelivery);
  const sections = isDelivery
    ? [
        { title: "Por despachar", items: scopeOrders.filter((o) => o.status !== "en_camino") },
        { title: "En curso", items: scopeOrders.filter((o) => o.status === "en_camino") },
      ].filter((s) => s.items.length > 0)
    : [{ title: "", items: scopeOrders.filter((o) => orderChannel(o) === channel) }].filter((s) => s.items.length > 0);

  return (
    <div className={PAGE_CONTAINER}>
      <PageHeader eyebrow={isDelivery ? "Delivery" : "Local"} title="Pedidos" help="Pedidos que están entrando. Avanza cada uno con su botón hasta entregarlo." stat={{ label: "Activos", value: scopeOrders.length }} />

      {/* Push notifications */}
      <PushNotificationBanner />

      {!isDelivery && (
        <ChannelTabs value={channel} onChange={setChannel} counts={channelCounts} only={["mesa", "llevar"]} />
      )}

      {/* Orders */}
      <section>
        {loading ? (
          <div className="flex justify-center py-16">
            <span
              className="material-symbols-outlined text-4xl text-outline animate-spin"
              style={{ fontVariationSettings: "'FILL' 0, 'wght' 300, 'GRAD' 0, 'opsz' 48" }}
            >
              progress_activity
            </span>
          </div>
        ) : sections.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-on-surface-variant gap-3">
            <span
              className="material-symbols-outlined text-5xl text-outline"
              style={{ fontVariationSettings: "'FILL' 0, 'wght' 300, 'GRAD' 0, 'opsz' 48" }}
            >
              receipt_long
            </span>
            <p className="font-bold text-sm">
              Sin pedidos {CHANNELS.find((c) => c.value === (isDelivery ? "delivery" : channel))!.label.toLowerCase()} por ahora
            </p>
          </div>
        ) : (
          <div className="space-y-8">
            {sections.map((section) => (
              <div key={section.title} className="space-y-3">
                {section.title && (
                  <h2 className="text-on-surface-variant text-xs font-black tracking-widest uppercase">
                    {section.title} ({section.items.length})
                  </h2>
                )}
                <div className="grid grid-cols-1 items-start md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {section.items.map((order) => (
                    <AdminOrderCard
                      key={order.id}
                      order={order}
                      deliveryProfiles={deliveryProfiles}
                      onAdvance={handleAdvance}
                      onAssign={handleAssign}
                      onCancel={handleCancel}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

    </div>
  );
}
