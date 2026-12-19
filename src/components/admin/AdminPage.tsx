"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import {
  assignDelivery,
  getActiveOrders,
  getDeliveryProfiles,
  updateOrderStatus,
} from "@/lib/api/admin";
import { countByChannel, orderChannel, type SalesChannel } from "@/lib/orders/channel";
import { supabase } from "@/lib/supabase";
import type { AdminOrder, AdminOrderStatus, DeliveryProfile } from "@/types/admin";

import { AdminOrderCard } from "./AdminOrderCard";
import { ChannelTabs } from "./ChannelTabs";
import { PAGE_CONTAINER, PageHeader } from "./PageHeader";
import { PushNotificationBanner } from "./PushNotificationBanner";

export function AdminPage() {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [deliveryProfiles, setDeliveryProfiles] = useState<DeliveryProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [channel, setChannel] = useState<SalesChannel>("ventas");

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
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  async function handleAdvance(id: string, next: AdminOrderStatus) {
    try {
      await updateOrderStatus(id, next);
    } catch {
      toast.error("No se pudo actualizar el pedido.");
    }
  }

  async function handleAssign(orderId: string, deliveryUserId: string) {
    try {
      await assignDelivery(orderId, deliveryUserId);
      toast.success("Delivery asignado correctamente.");
    } catch {
      toast.error("No se pudo asignar el delivery.");
    }
  }

  async function handleCancel(id: string) {
    try {
      await updateOrderStatus(id, "cancelado");
    } catch {
      toast.error("No se pudo cancelar el pedido.");
    }
  }

  const activeOrders = orders.filter(
    (o) => o.status !== "entregado" && o.status !== "cancelado",
  );
  const channelCounts = countByChannel(activeOrders);
  const channelOrders = activeOrders.filter((o) => orderChannel(o) === channel);

  return (
    <div className={PAGE_CONTAINER}>
      <PageHeader eyebrow="Operación" title="Pedidos" help="Pedidos que están entrando. Avanza cada uno con su botón hasta entregarlo." stat={{ label: "Activos", value: activeOrders.length }} />

      {/* Push notifications */}
      <PushNotificationBanner />

      <ChannelTabs value={channel} onChange={setChannel} counts={channelCounts} />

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
        ) : channelOrders.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-on-surface-variant gap-3">
            <span
              className="material-symbols-outlined text-5xl text-outline"
              style={{ fontVariationSettings: "'FILL' 0, 'wght' 300, 'GRAD' 0, 'opsz' 48" }}
            >
              receipt_long
            </span>
            <p className="font-bold text-sm">
              {channel === "ventas" ? "Sin ventas en el local por ahora" : "Sin pedidos de delivery por ahora"}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 items-start md:grid-cols-2 lg:grid-cols-3 gap-6">
            {channelOrders.map((order) => (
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
        )}
      </section>

    </div>
  );
}
