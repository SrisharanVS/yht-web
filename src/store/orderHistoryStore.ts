import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { OrderType } from "@/types";

export interface HistoryOrder {
  id: string;
  orderNumber: string;
  type: OrderType;
  createdAt: string;
  status: string;
  totalPrice: number;
}

interface OrderHistoryStore {
  orders: HistoryOrder[];
  addOrder: (order: HistoryOrder) => void;
  updateOrderStatus: (id: string, status: string) => void;
  clearHistory: () => void;
}

export const useOrderHistoryStore = create<OrderHistoryStore>()(
  persist(
    (set) => ({
      orders: [],

      addOrder: (order) => {
        set((state) => {
          // Avoid duplicate entries
          const exists = state.orders.some((o) => o.id === order.id);
          if (exists) return state;
          return { orders: [order, ...state.orders] };
        });
      },

      updateOrderStatus: (id, status) => {
        set((state) => ({
          orders: state.orders.map((o) =>
            o.id === id ? { ...o, status } : o
          ),
        }));
      },

      clearHistory: () => set({ orders: [] }),
    }),
    {
      name: "yht-order-history",
    }
  )
);
