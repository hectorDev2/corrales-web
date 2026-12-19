import { create } from "zustand";
import { persist } from "zustand/middleware";

/** Último pedido web hecho en este celular, para volver a ver su estado. */
export const useLastOrder = create<{
  orderId: string | null;
  savedAt: number;
  save: (orderId: string) => void;
}>()(
  persist(
    (set) => ({
      orderId: null,
      savedAt: 0,
      save: (orderId) => set({ orderId, savedAt: Date.now() }),
    }),
    { name: "corrales-last-order" },
  ),
);
