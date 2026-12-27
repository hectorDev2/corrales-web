import type { AdminOrder } from "@/types/admin";

const plain = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Busca por número (#21), cliente, teléfono, dirección o repartidor, sin importar tildes ni mayúsculas. */
export function matchesOrder(
  order: Pick<AdminOrder, "order_number" | "customer_name" | "customer_phone" | "customer_address" | "assigned_profile">,
  query: string,
): boolean {
  const text = plain(
    [
      `#${order.order_number}`,
      order.customer_name,
      order.customer_phone.replace(/\s/g, ""),
      order.customer_address,
      order.assigned_profile?.full_name,
    ].join(" "),
  );
  const q = plain(query.trim());
  // Un teléfono escrito con espacios («999 999 999») se busca junto.
  return text.includes(/^[\d\s]+$/.test(q) ? q.replace(/\s/g, "") : q);
}
