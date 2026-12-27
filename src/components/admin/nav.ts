export interface NavItem {
  href: string;
  icon: string;
  label: string;
}

export interface NavGroup {
  title: string;
  icon: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    title: "Local",
    icon: "storefront",
    items: [
      { href: "/admin", icon: "receipt_long", label: "Pedidos" },
      { href: "/cocina", icon: "skillet", label: "Cocina" },
      { href: "/admin/mesas", icon: "table_restaurant", label: "Mesas" },
      { href: "/admin/reservas", icon: "event_seat", label: "Reservas" },
      { href: "/admin/historial", icon: "history", label: "Historial" },
    ],
  },
  {
    title: "General",
    icon: "tune",
    items: [
      { href: "/admin/atencion", icon: "schedule", label: "Atención de pedidos" },
      { href: "/admin/productos", icon: "restaurant_menu", label: "Productos" },
      { href: "/admin/categorias", icon: "category", label: "Categorías" },
      { href: "/admin/usuarios", icon: "group_add", label: "Repartidores y personal" },
      { href: "/admin/facturacion", icon: "receipt", label: "Facturación" },
      { href: "/admin/postulaciones", icon: "work", label: "Postulaciones" },
      { href: "/admin/contenido", icon: "edit_note", label: "Contenido" },
    ],
  },
  {
    title: "Delivery",
    icon: "delivery_dining",
    items: [
      { href: "/admin/delivery", icon: "two_wheeler", label: "En curso" },
      { href: "/admin/delivery/zonas", icon: "map", label: "Zonas y precios" },
      { href: "/admin/delivery/historial", icon: "task_alt", label: "Entregados" },
      { href: "/admin/delivery/ranking", icon: "leaderboard", label: "Ranking" },
    ],
  },
];

/** Accesos fijos de la barra inferior en móvil; el resto vive en «Más». */
export const MOBILE_PRIMARY: NavItem[] = [
  { href: "/admin", icon: "receipt_long", label: "Pedidos" },
  { href: "/admin/delivery", icon: "delivery_dining", label: "Delivery" },
  { href: "/admin/productos", icon: "restaurant_menu", label: "Productos" },
];

/** Solo queda activo el enlace más específico: el detalle de un delivery marca «En curso»; zonas, el suyo. */
export function isNavActive(pathname: string, href: string) {
  const [best] = NAV_GROUPS.flatMap((group) => group.items)
    .map((item) => item.href)
    .filter((h) => pathname === h || (h !== "/admin" && pathname.startsWith(`${h}/`)))
    .sort((a, b) => b.length - a.length);
  return best === href;
}
