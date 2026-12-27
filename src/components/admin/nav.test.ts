import { expect, it } from "vitest";

import { NAV_GROUPS, isNavActive } from "./nav";

const active = (pathname: string) =>
  NAV_GROUPS.flatMap((g) => g.items.filter((i) => isNavActive(pathname, i.href)).map((i) => `${g.title}: ${i.label}`));

it.each([
  ["/admin", ["Local: Pedidos"]],
  ["/admin/productos", ["General: Productos"]],
  ["/admin/delivery", ["Delivery: En curso"]],
  ["/admin/delivery/zonas", ["Delivery: Zonas y precios"]],
  ["/admin/delivery/un-pedido", ["Delivery: En curso"]],
  ["/admin/otra", []],
])("%s marca un solo enlace", (pathname, expected) => {
  expect(active(pathname)).toEqual(expected);
});
