// src/store/cartStore.ts
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { CartItem, Product, PriceOption } from '../types';

interface CartState {
  items: CartItem[];
  addItem: (product: Product, selectedWeight: PriceOption, quantity?: number) => void;
  removeItem: (productId: string, weightLabel: string) => void;
  updateQuantity: (productId: string, weightLabel: string, quantity: number) => void;
  syncWithCatalog: (catalogProducts: Product[]) => boolean;
  clearCart: () => void;
  totalItems: () => number;
  totalPrice: () => number;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],

      addItem: (product, selectedWeight, quantity = 1) => {
        set((state) => {
          const existingIndex = state.items.findIndex(
            (item) =>
              item.product.id === product.id &&
              item.selectedWeight.weight === selectedWeight.weight
          );
          if (existingIndex >= 0) {
            const updated = [...state.items];
            updated[existingIndex].quantity += quantity;
            return { items: updated };
          }
          return { items: [...state.items, { product, selectedWeight, quantity }] };
        });
      },

      removeItem: (productId, weightLabel) => {
        set((state) => ({
          items: state.items.filter(
            (item) =>
              !(item.product.id === productId && item.selectedWeight.weight === weightLabel)
          ),
        }));
      },

      updateQuantity: (productId, weightLabel, quantity) => {
        if (quantity <= 0) {
          get().removeItem(productId, weightLabel);
          return;
        }
        set((state) => ({
          items: state.items.map((item) =>
            item.product.id === productId && item.selectedWeight.weight === weightLabel
              ? { ...item, quantity }
              : item
          ),
        }));
      },

      clearCart: () => set({ items: [] }),

      syncWithCatalog: (catalogProducts) => {
        const currentItems = get().items;
        if (!currentItems.length || !catalogProducts.length) return false;

        let priceChanged = false;
        let changedAny = false;

        const updatedItems = currentItems.map((item) => {
          const liveProduct = catalogProducts.find(
            (p) => p.id === item.product.id || p.slug === item.product.slug
          );
          if (!liveProduct || !liveProduct.prices?.length) return item;

          const matchedWeight =
            liveProduct.prices.find(
              (p) =>
                p.weight.trim().toLowerCase() === item.selectedWeight.weight.trim().toLowerCase()
            ) ||
            liveProduct.prices.find((p) => p.weightKg === item.selectedWeight.weightKg) ||
            liveProduct.prices[0];

          const isDifferentPrice =
            matchedWeight.price !== item.selectedWeight.price ||
            matchedWeight.originalPrice !== item.selectedWeight.originalPrice ||
            matchedWeight.weight !== item.selectedWeight.weight;
          const isDifferentProduct =
            liveProduct.name !== item.product.name ||
            JSON.stringify(liveProduct.prices) !== JSON.stringify(item.product.prices);

          if (matchedWeight.price !== item.selectedWeight.price) {
            priceChanged = true;
          }
          if (isDifferentPrice || isDifferentProduct) {
            changedAny = true;
            return {
              ...item,
              product: liveProduct,
              selectedWeight: matchedWeight,
            };
          }
          return item;
        });

        if (changedAny) {
          set({ items: updatedItems });
        }
        return priceChanged;
      },

      totalItems: () => get().items.reduce((sum, item) => sum + item.quantity, 0),

      totalPrice: () =>
        get().items.reduce(
          (sum, item) => sum + item.selectedWeight.price * item.quantity,
          0
        ),
    }),
    { name: 'golden-grain-cart' }
  )
);
