import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  getStoreSettings: vi.fn(),
  saveStoreSettings: vi.fn(),
  countRecentWebOrders: vi.fn(),
}));
vi.mock("@/lib/api/store-settings", () => api);

import { AdminStorePage } from "./AdminStorePage";

it("pausa los pedidos y guarda o quita el tope", async () => {
  api.getStoreSettings.mockResolvedValue({
    paused: false,
    max_orders_per_hour: null,
    opens_at: "11:00",
    closes_at: "22:00",
  });
  api.saveStoreSettings.mockResolvedValue(undefined);
  api.countRecentWebOrders.mockResolvedValue(3);
  const user = userEvent.setup();
  render(<AdminStorePage />);

  await user.click(await screen.findByRole("button", { name: "Pausar pedidos" }));
  expect(api.saveStoreSettings).toHaveBeenLastCalledWith({ paused: true });
  expect(await screen.findByRole("button", { name: "Reanudar pedidos" })).toBeInTheDocument();

  const hours = { opens_at: "11:00", closes_at: "22:00" };
  const max = screen.getByLabelText("Máximo de pedidos web por hora");
  await user.type(max, "12");
  await user.click(screen.getByRole("button", { name: "Guardar" }));
  expect(api.saveStoreSettings).toHaveBeenLastCalledWith({ max_orders_per_hour: 12, ...hours });

  await user.clear(max);
  await user.click(screen.getByRole("button", { name: "Guardar" }));
  expect(api.saveStoreSettings).toHaveBeenLastCalledWith({ max_orders_per_hour: null, ...hours });
});
