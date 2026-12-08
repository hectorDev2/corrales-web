/**
 * Catálogo de la experiencia "Arma tu bandeja".
 *
 * Cada item se enlaza con un producto real de la carta por nombre (`productName`)
 * y usa su primera variante para precio y stock. Las cremas no existen como
 * producto: se muestran como cortesía (S/ 0) y no se envían al carrito.
 *
 * Las posiciones (`slots`) están en unidades 3D de la escena: x/z sobre la
 * bandeja, `rot` es el giro en Y (radianes) y `lift` la altura extra cuando la
 * pieza descansa sobre un plato.
 */
import type { Product, ProductVariant } from "@/types/product";

export type FoodKind = "pollo" | "papas" | "ensalada" | "bebida" | "crema";

export interface Slot {
  x: number;
  z: number;
  rot: number;
  lift: number;
}

export interface TrayItem {
  id: string;
  name: string;
  description: string;
  kind: FoodKind;
  /** Nombre exacto del producto en la carta. Sin él, el item es de cortesía. */
  productName?: string;
  /** Color de la crema (solo kind === "crema") */
  color?: string;
  slots: ReadonlyArray<Slot>;
}

export interface Plate {
  x: number;
  z: number;
  radius: number;
}

/** Plato principal (pollo + papas) y plato de la ensalada. */
export const PLATES: ReadonlyArray<Plate> = [
  { x: -0.93, z: 0, radius: 0.95 },
  { x: 0.85, z: -0.5, radius: 0.5 },
];

const PLATE_LIFT = 0.02;
const [MAIN, SALAD] = PLATES;

/** Pollo en círculo sobre el plato, con el hueso hacia afuera. */
const pollo = [205, 335, 90].map((deg): Slot => {
  const a = (deg * Math.PI) / 180;
  return {
    x: MAIN.x + Math.cos(a) * 0.5,
    z: MAIN.z + Math.sin(a) * 0.5,
    rot: -a,
    lift: PLATE_LIFT,
  };
});

export const TRAY_ITEMS: ReadonlyArray<TrayItem> = [
  {
    id: "pollo",
    name: "Pollo a la brasa",
    description: "1/8 de pollo, dorado",
    kind: "pollo",
    productName: "1/8 de Pollo a la Brasa",
    slots: pollo,
  },
  {
    id: "papas",
    name: "Papas fritas",
    description: "Porción crocante",
    kind: "papas",
    productName: "Papas Fritas",
    slots: [{ x: MAIN.x, z: MAIN.z, rot: 0.4, lift: PLATE_LIFT }],
  },
  {
    id: "ensalada",
    name: "Ensalada fresca",
    description: "Lechuga, tomate y pepino",
    kind: "ensalada",
    productName: "Ensalada Fresca",
    slots: [{ x: SALAD.x, z: SALAD.z, rot: 0.3, lift: PLATE_LIFT }],
  },
  {
    id: "bebida",
    name: "Gaseosa",
    description: "Vaso bien helado",
    kind: "bebida",
    productName: "Gaseosa",
    slots: [
      { x: 1.62, z: -0.85, rot: 0, lift: 0 },
      { x: 1.62, z: -0.3, rot: 0, lift: 0 },
    ],
  },
  {
    id: "aji",
    name: "Ají",
    description: "Cremita picante · cortesía",
    kind: "crema",
    color: "#8bc34a",
    slots: [{ x: 0.35, z: 0.85, rot: 0, lift: 0 }],
  },
  {
    id: "mayo",
    name: "Mayonesa",
    description: "Cremita suave · cortesía",
    kind: "crema",
    color: "#fff1b8",
    slots: [{ x: 0.8, z: 0.85, rot: 0, lift: 0 }],
  },
  {
    id: "ketchup",
    name: "Ketchup",
    description: "Clásico de siempre · cortesía",
    kind: "crema",
    color: "#e4002b",
    slots: [{ x: 1.25, z: 0.85, rot: 0, lift: 0 }],
  },
];

export function getTrayItem(id: string): TrayItem | undefined {
  return TRAY_ITEMS.find((i) => i.id === id);
}

export interface ResolvedItem {
  product: Product;
  variant: ProductVariant;
}

const norm = (s: string) => s.trim().toLowerCase();

/** Enlaza un item con su producto real (primera variante). null si no existe o no hay stock. */
export function resolveItem(item: TrayItem, products: ReadonlyArray<Product>): ResolvedItem | null {
  if (!item.productName) return null;
  const product = products.find((p) => norm(p.name) === norm(item.productName!));
  const variant = product?.variants[0];
  if (!product || !variant || variant.stock <= 0) return null;
  return { product, variant };
}

/** Cantidad máxima: lugares en la bandeja y stock disponible. */
export function maxQty(item: TrayItem, resolved: ResolvedItem | null): number {
  if (!item.productName) return item.slots.length; // cortesía
  return resolved ? Math.min(item.slots.length, resolved.variant.stock) : 0;
}

export function calcTrayTotal(
  counts: Record<string, number>,
  resolved: Record<string, ResolvedItem | null>,
): number {
  return TRAY_ITEMS.reduce(
    (sum, item) => sum + (resolved[item.id]?.variant.price ?? 0) * (counts[item.id] ?? 0),
    0,
  );
}
