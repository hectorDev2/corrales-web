import type { Product } from "@/types/product";

/**
 * El producto tiene opciones para elegir (salsas, acompañamientos…), así que no
 * se puede agregar al carrito de un toque: hay que pasar por su detalle. Si se
 * agrega sin ellas, la base rechaza el pedido («Faltan opciones obligatorias»).
 */
export function needsOptionChoice(product: Pick<Product, "optionGroups" | "hasOptions">): boolean {
  return Boolean(product.hasOptions) || (product.optionGroups?.length ?? 0) > 0;
}
