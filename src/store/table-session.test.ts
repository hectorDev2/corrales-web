import { beforeEach, describe, expect, it } from "vitest";

import { useTableSession } from "./table-session";

const mesa = (token: string) => ({ token, label: "4", zone: "Piso 1" });

describe("sesión de mesa", () => {
  beforeEach(() => useTableSession.setState({ table: null, orders: [] }));

  it("recuerda los pedidos hechos en la mesa, el más reciente primero y sin repetir", () => {
    const s = useTableSession.getState();
    s.setTable(mesa("a"));
    s.addOrder(10);
    s.addOrder(11);
    s.addOrder(10);
    expect(useTableSession.getState().orders).toEqual([10, 11]);
  });

  it("olvida los pedidos al cambiar de mesa o salir, pero no al volver a escanear la misma", () => {
    const s = useTableSession.getState();
    s.setTable(mesa("a"));
    s.addOrder(10);
    s.setTable(mesa("a"));
    expect(useTableSession.getState().orders).toEqual([10]);
    s.setTable(mesa("b"));
    expect(useTableSession.getState().orders).toEqual([]);
    s.addOrder(12);
    s.clearTable();
    expect(useTableSession.getState().orders).toEqual([]);
  });
});
