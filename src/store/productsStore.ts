// src/store/productsStore.ts
import { create } from 'zustand';
import { Product } from '../types';
import { products as initialProducts, varieties as initialVarieties } from '../data/products';
import { useCartStore } from './cartStore';

interface ProductsState {
  products: Product[];
  varieties: string[];
  isLoading: boolean;
  hasLoadedFromServer: boolean;
  error: string | null;
  fetchProducts: (options?: { forceFresh?: boolean }) => Promise<boolean>;
}

function safeArray<T>(val: unknown, fallback: T[] = []): T[] {
  if (Array.isArray(val)) return val as T[];
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val);
      if (Array.isArray(parsed)) return parsed as T[];
    } catch {
      if (val.includes(',')) {
        return val.split(',').map((s) => s.trim()).filter(Boolean) as unknown as T[];
      }
      if (val.trim()) {
        return [val.trim()] as unknown as T[];
      }
    }
  }
  return fallback;
}

function normalizeProduct(p: Product): Product {
  const images = safeArray<string>(p.images, [p.image || '/assets/rice-bowl.jpg']);
  const primaryImage = p.image || images[0] || '/assets/rice-bowl.jpg';
  return {
    ...p,
    image: primaryImage,
    badges: safeArray<string>(p.badges, ['Premium Quality']),
    prices: safeArray(p.prices, [{ weight: '26 kg', weightKg: 26, price: 1100, originalPrice: 1250 }]),
    images: images[0] === primaryImage ? images : [primaryImage, ...images.filter((img) => img !== primaryImage)],
    bestFor: safeArray<string>(p.bestFor, ['Daily Cooking']),
  };
}

export const useProductsStore = create<ProductsState>((set, get) => ({
  products: [],
  varieties: [],
  isLoading: true,
  hasLoadedFromServer: false,
  error: null,

  fetchProducts: async (options) => {
    set({ isLoading: true, error: null });
    try {
      const url = options?.forceFresh ? `/api/products?fresh=1&_=${Date.now()}` : '/api/products';
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      const data: Product[] = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        const normalized = data.map(normalizeProduct);
        const uniqueVarieties = [...new Set(normalized.map((p) => p.variety))];
        set({
          products: normalized,
          varieties: uniqueVarieties,
          isLoading: false,
          hasLoadedFromServer: true,
          error: null,
        });
        return useCartStore.getState().syncWithCatalog(normalized);
      } else {
        if (get().products.length === 0) {
          set({
            products: initialProducts.map(normalizeProduct),
            varieties: initialVarieties,
            isLoading: false,
            hasLoadedFromServer: true,
          });
        } else {
          set({ isLoading: false, hasLoadedFromServer: true });
        }
        return false;
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to fetch products';
      if (get().products.length === 0) {
        set({
          products: initialProducts.map(normalizeProduct),
          varieties: initialVarieties,
          isLoading: false,
          hasLoadedFromServer: true,
          error: message,
        });
      } else {
        set({ isLoading: false, hasLoadedFromServer: true, error: message });
      }
      return false;
    }
  },
}));
