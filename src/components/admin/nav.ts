export interface NavItem {
  href: string;
  icon: string;
  label: string;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    title: "Local",
    items: [
      { href: "/admin", icon: "receipt_long", label: "Pedidos" },
      { href: "/cocina", icon: "skillet", label: "Cocina" },
      { href: "/admin/mesas", icon: "table_restaurant", label: "Mesas" },
      { href: "/admin/reservas", icon: "event_seat", label: "Reservas" },
      { href: "/admin/historial", icon: "history", label: "Historial" },
      { href: "/admin/productos", icon: "restaurant_menu", label: "Productos" },
      { href: "/admin/categorias", icon: "category", label: "Categorías" },
    ],
  },
  {
    title: "Delivery",
    items: [
      { href: "/admin/delivery", icon: "delivery_dining", label: "Delivery" },
      { href: "/admin/delivery/historial", icon: "task_alt", label: "Entregados" },
      { href: "/admin/delivery/ranking", icon: "leaderboard", label: "Ranking" },
      { href: "/admin/usuarios", icon: "group_add", label: "Repartidores y personal" },
    ],
  },
  {
    title: "General",
    items: [
      { href: "/admin/facturacion", icon: "receipt", label: "Facturación" },
      { href: "/admin/postulaciones", icon: "work", label: "Postulaciones" },
      { href: "/admin/contenido", icon: "edit_note", label: "Contenido" },
    ],
  },
];

/** Accesos fijos de la barra inferior en móvil; el resto vive en «Más». */
export const MOBILE_PRIMARY: NavItem[] = [
  NAV_GROUPS[0].items[0], // Pedidos del local
  NAV_GROUPS[1].items[0], // Delivery
  NAV_GROUPS[0].items[5], // Productos
];

export function isNavActive(pathname: string, href: string) {
  // Estas dos tienen subpáginas con su propio enlace: solo coinciden exactas.
  return href === "/admin" || href === "/admin/delivery" ? pathname === href : pathname.startsWith(href);
}
