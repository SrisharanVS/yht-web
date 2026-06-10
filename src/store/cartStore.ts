// Zustand cart store — client-side shopping cart state
// Persisted to localStorage so cart survives page refreshes

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CartItem, OrderType } from "@/types";

interface CartStore {
  items: CartItem[];
  orderType: OrderType;
  notes: string;

  // Actions
  addItem: (item: CartItem) => void;
  removeItem: (dishId: string) => void;
  updateQuantity: (dishId: string, quantity: number) => void;
  setOrderType: (type: OrderType) => void;
  setNotes: (notes: string) => void;
  clearCart: () => void;

  // Computed
  totalItems: () => number;
  totalPrice: () => number;
}

export const useCartStore = create<CartStore>()(
  persist(
    (set, get) => ({
      items: [],
      orderType: "DINING",
      notes: "",

      addItem: (item) => {
        set((state) => {
          const existing = state.items.find((i) => i.dishId === item.dishId);
          if (existing) {
            return {
              items: state.items.map((i) =>
                i.dishId === item.dishId
                  ? { ...i, quantity: i.quantity + 1 }
                  : i
              ),
            };
          }
          return { items: [...state.items, { ...item, quantity: 1 }] };
        });
      },

      removeItem: (dishId) => {
        set((state) => ({
          items: state.items.filter((i) => i.dishId !== dishId),
        }));
      },

      updateQuantity: (dishId, quantity) => {
        if (quantity <= 0) {
          get().removeItem(dishId);
          return;
        }
        set((state) => ({
          items: state.items.map((i) =>
            i.dishId === dishId ? { ...i, quantity } : i
          ),
        }));
      },

      setOrderType: (type) => set({ orderType: type }),
      setNotes: (notes) => set({ notes }),
      clearCart: () => set({ items: [], notes: "" }),

      totalItems: () => get().items.reduce((sum, i) => sum + i.quantity, 0),
      totalPrice: () =>
        get().items.reduce((sum, i) => sum + i.price * i.quantity, 0),
    }),
    {
      name: "yht-cart",
      // Only persist items and orderType — not computed functions
      partialize: (state) => ({
        items: state.items,
        orderType: state.orderType,
      }),
    }
  )
);
