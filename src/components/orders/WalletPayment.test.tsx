import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

import { WalletPayment } from "./WalletPayment";

it("muestra lo que falta y permite sumar a otra persona que paga", async () => {
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => new Response("{}"));
  vi.stubGlobal("fetch", fetchMock);
  const { rerender } = render(
    <WalletPayment orderId="o1" payment={{ totalCents: 1200, paidCents: 0, payer: null }} />,
  );
  expect(screen.getByText("S/ 12.00")).toBeInTheDocument();

  await userEvent.type(screen.getByRole("textbox"), "Rosa");
  expect(screen.getByRole("button", { name: "Guardar nombre" })).toBeDisabled();
  await userEvent.type(screen.getByRole("textbox"), " Quispe");
  await userEvent.click(screen.getByRole("button", { name: "Guardar nombre" }));
  expect(JSON.parse(fetchMock.mock.calls[0][1].body as string)).toEqual({
    id: "o1",
    payer: "Rosa Quispe",
  });

  rerender(
    <WalletPayment
      orderId="o1"
      payment={{ totalCents: 1200, paidCents: 1000, payer: "Rosa Quispe" }}
    />,
  );
  expect(screen.getByText(/Recibimos S\/ 10\.00 de S\/ 12\.00/)).toBeInTheDocument();
  expect(screen.getByText("S/ 2.00")).toBeInTheDocument();
  await userEvent.type(screen.getByRole("textbox"), "Luis Huaman");
  await userEvent.click(screen.getByRole("button", { name: "Agregar nombre" }));
  expect(JSON.parse(fetchMock.mock.calls[1][1].body as string).payer).toBe("Luis Huaman");
  vi.unstubAllGlobals();
});
