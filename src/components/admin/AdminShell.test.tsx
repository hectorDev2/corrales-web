import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { AdminShell } from "./AdminShell";

let pathname = "/admin";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));
vi.mock("@/components/auth/LogoutButton", () => ({ LogoutButton: () => null }));

it("despliega una sección sin navegar y al cambiar de página abre la que corresponde", () => {
  const { rerender } = render(<AdminShell>contenido</AdminShell>);
  const nav = within(screen.getByRole("navigation", { name: "Administración" }));
  const links = () => nav.queryAllByRole("link").map((a) => a.getAttribute("href"));
  const section = (name: RegExp) => nav.getByRole("button", { name });

  expect(links()).toContain("/admin/mesas");

  fireEvent.click(section(/Delivery/));
  expect(section(/Delivery/)).toHaveAttribute("aria-expanded", "true");
  expect(links()).toContain("/admin/delivery/zonas");
  expect(links()).not.toContain("/admin/mesas");

  fireEvent.click(section(/Delivery/));
  expect(links()).toEqual([]);

  pathname = "/admin/productos";
  rerender(<AdminShell>contenido</AdminShell>);
  expect(links()).toContain("/admin/categorias");
});
