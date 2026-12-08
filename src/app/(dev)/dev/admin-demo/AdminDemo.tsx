"use client";

import { useMemo, useState } from "react";

import { AdminShell, PAGE_CONTAINER, PageHeader } from "@/components/admin";
import { AdminOrderCard } from "@/components/admin/AdminOrderCard";
import { BentoStats } from "@/components/admin/BentoStats";
import { ChannelTabs } from "@/components/admin/ChannelTabs";
import { TableMap } from "@/components/admin/tables/TableFloor";
import type { RestaurantTable, TableActiveOrder } from "@/lib/api/tables";
import { countByChannel, orderChannel, type SalesChannel } from "@/lib/orders/channel";
import type { AdminOrder, DeliveryProfile } from "@/types/admin";

/** Vista de solo lectura: las acciones no hacen nada (no se escribe en la base). */
const noop = () => {};
const noopAsync = async () => {};

export function AdminDemo({
  view,
  initialChannel,
  orders,
  tables,
  tableOrders,
  riders,
}: {
  view: "pedidos" | "mesas";
  initialChannel: SalesChannel;
  orders: AdminOrder[];
  tables: RestaurantTable[];
  tableOrders: TableActiveOrder[];
  riders: DeliveryProfile[];
}) {
  const [channel, setChannel] = useState<SalesChannel>(initialChannel);
  const ordersByTable = useMemo(() => {
    const m = new Map<string, TableActiveOrder[]>();
    for (const o of tableOrders) m.set(o.table_id, [...(m.get(o.table_id) ?? []), o]);
    return m;
  }, [tableOrders]);

  return (
    <AdminShell>
      <div className={PAGE_CONTAINER}>
        {view === "mesas" ? (
          <>
            <PageHeader eyebrow="Operación" title="Mesas" />
            <TableMap tables={tables} ordersByTable={ordersByTable} onChanged={noopAsync} />
          </>
        ) : (
          <>
            <PageHeader
              eyebrow="Operación"
              title="Pedidos"
              stat={{ label: "Activos", value: orders.length }}
            />
            <BentoStats orders={orders} />
            <ChannelTabs value={channel} onChange={setChannel} counts={countByChannel(orders)} />
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {orders.filter((o) => orderChannel(o) === channel).map((order) => (
                <AdminOrderCard
                  key={order.id}
                  order={order}
                  deliveryProfiles={riders}
                  onAdvance={noop}
                  onAssign={noop}
                  onCancel={noop}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </AdminShell>
  );
}
