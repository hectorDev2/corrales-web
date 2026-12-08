import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface TableSession {
  token: string;
  label: string;
  zone: string;
}

interface TableSessionStore {
  table: TableSession | null;
  /** Números de pedido hechos desde esta mesa en este celular (para ver su estado). */
  orders: number[];
  setTable: (table: TableSession) => void;
  clearTable: () => void;
  addOrder: (orderNumber: number) => void;
}

const MAX_ORDERS = 10;

/** Mesa a la que está vinculado el cliente tras escanear el QR. */
export const useTableSession = create<TableSessionStore>()(
  persist(
    (set) => ({
      table: null,
      orders: [],
      // Al cambiar de mesa se olvidan los pedidos de la anterior.
      setTable: (table) =>
        set((state) => ({ table, orders: state.table?.token === table.token ? state.orders : [] })),
      clearTable: () => set({ table: null, orders: [] }),
      addOrder: (orderNumber) =>
        set((state) => ({
          orders: [orderNumber, ...state.orders.filter((n) => n !== orderNumber)].slice(
            0,
            MAX_ORDERS,
          ),
        })),
    }),
    { name: "corrales-table-session" },
  ),
);
