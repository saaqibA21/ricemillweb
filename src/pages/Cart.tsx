// src/pages/Cart.tsx
import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Trash2, Plus, Minus, ShoppingBag, ArrowRight } from 'lucide-react';
import { useCartStore } from '../store/cartStore';
import { useAuthStore } from '../store/authStore';
import { useProductsStore } from '../store/productsStore';
import toast from 'react-hot-toast';

export default function Cart() {
  const { items, removeItem, updateQuantity, totalPrice, totalItems } = useCartStore();
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn);
  const navigate = useNavigate();

  useEffect(() => {
    if (useCartStore.getState().items.length === 0) return;
    useProductsStore
      .getState()
      .fetchProducts({ forceFresh: true })
      .then((priceChanged) => {
        if (priceChanged) {
          toast('Cart prices have been updated to the latest rates.');
        }
      });
  }, []);

  const total = totalPrice();
  const count = totalItems();
  const grandTotal = total;

  const handleCheckout = () => {
    if (!isLoggedIn) {
      navigate('/login?redirect=/checkout');
    } else {
      navigate('/checkout');
    }
  };

  if (items.length === 0) {
    return (
      <main className="pt-24 pb-20 min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-8xl mb-6">🛒</div>
          <h2 className="font-serif text-3xl text-[#1c1917] mb-3">Your cart is empty</h2>
          <p className="text-stone-500 mb-8 font-medium">Add some premium rice to get started!</p>
          <Link to="/shop" className="btn-primary text-lg px-8 py-4">
            <ShoppingBag className="w-5 h-5" />
            Shop Rice
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="pt-24 pb-20 min-h-screen">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="section-title mb-2 text-[#1c1917]">Your Cart</h1>
        <p className="text-stone-500 mb-6 font-medium">{count} item{count !== 1 ? 's' : ''}</p>

        {/* Parcel Pickup Notice Banner */}
        <div className="mb-8 p-4 rounded-xl bg-[#fefce8] border border-[#d4a017] flex items-start gap-3 shadow-sm">
          <span className="text-xl">📦</span>
          <div>
            <p className="text-sm font-bold text-[#b7860e]">
              Parcel Counter Pickup Only (No Home Delivery) • Tamil Nadu Freight ₹109 / bag
            </p>
            <p className="text-xs text-stone-600 mt-0.5 leading-relaxed">
              Rice bags (25kg – 50kg) are booked via <strong>mSs Parcel Service</strong> or <strong>A1 Speed Parcel Service</strong> across 1,228+ locations. <strong>Freight fees all over Tamil Nadu are ₹109 per bag, to be payable at pickup counter.</strong>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Cart Items */}
          <div className="lg:col-span-2 space-y-4">
            {items.map((item) => {
              const key = `${item.product.id}-${item.selectedWeight.weight}`;
              return (
                <div key={key} className="card p-3.5 sm:p-4 flex gap-3 sm:gap-4 items-center bg-white shadow-sm">
                  {/* Image */}
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden bg-[#faf8f5] shrink-0 border border-[#e8e2d5]">
                    <img
                      src={item.product.image}
                      alt={item.product.name}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src =
                          'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="96" height="96" fill="%23faf8f5"%3E%3Crect width="96" height="96"/%3E%3Ctext x="50%25" y="50%25" font-size="32" fill="%23d4a017" text-anchor="middle" dominant-baseline="middle"%3E🌾%3C/text%3E%3C/svg%3E';
                      }}
                    />
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <Link
                      to={`/product/${item.product.slug}`}
                      className="font-serif font-bold text-[#1c1917] hover:text-[#b7860e] transition-colors text-sm sm:text-base line-clamp-1"
                    >
                      {item.product.name}
                    </Link>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[#b7860e] text-xs sm:text-sm font-semibold">{item.selectedWeight.weight}</span>
                      <span className="text-stone-300 text-xs">•</span>
                      <span className="text-stone-500 text-xs truncate font-medium">{item.product.variety}</span>
                    </div>

                    <div className="flex items-center justify-between mt-2.5 sm:mt-3">
                      {/* Quantity controls */}
                      <div className="flex items-center gap-1.5 sm:gap-2">
                        <button
                          onClick={() =>
                            updateQuantity(
                              item.product.id,
                              item.selectedWeight.weight,
                              item.quantity - 1
                            )
                          }
                          className="w-8 h-8 rounded-lg bg-[#faf8f5] border border-[#e8e2d5] flex items-center justify-center text-[#1c1917] hover:border-[#d4a017] hover:bg-white active:scale-95 transition-all shadow-sm"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-7 text-center text-[#1c1917] font-bold text-sm">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() =>
                            updateQuantity(
                              item.product.id,
                              item.selectedWeight.weight,
                              item.quantity + 1
                            )
                          }
                          className="w-8 h-8 rounded-lg bg-[#faf8f5] border border-[#e8e2d5] flex items-center justify-center text-[#1c1917] hover:border-[#d4a017] hover:bg-white active:scale-95 transition-all shadow-sm"
                          aria-label="Increase quantity"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Price + Remove */}
                      <div className="flex items-center gap-3 sm:gap-4">
                        <span className="text-[#b7860e] font-bold text-base sm:text-lg">
                          ₹{(item.selectedWeight.price * item.quantity).toLocaleString()}
                        </span>
                        <button
                          onClick={() =>
                            removeItem(item.product.id, item.selectedWeight.weight)
                          }
                          className="p-1.5 text-stone-400 hover:text-red-500 active:scale-95 transition-colors"
                          title="Remove item"
                          aria-label="Remove item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Order Summary */}
          <div className="lg:col-span-1">
            <div className="card p-6 sticky top-24 bg-white shadow-sm">
              <h2 className="font-serif font-bold text-[#1c1917] text-xl mb-6">Order Summary</h2>

              <div className="space-y-3 mb-6">
                <div className="flex justify-between text-sm">
                  <span className="text-stone-600">Subtotal ({count} items)</span>
                  <span className="text-[#1c1917] font-semibold">₹{total.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-sm items-center">
                  <span className="text-stone-600">Freight Fee (Tamil Nadu)</span>
                  <span className="badge badge-green text-xs font-semibold">
                    ₹109 / bag (Pay at Counter)
                  </span>
                </div>
                <p className="text-[11px] text-stone-600 leading-tight">
                  📦 Freight fees all over Tamil Nadu: <strong>₹109 per bag</strong> to be payable at pickup counter.
                </p>
              </div>

              <div className="border-t border-[#f0eae1] pt-4 mb-6">
                <div className="flex justify-between font-bold text-lg">
                  <span className="text-[#1c1917]">Total</span>
                  <span className="text-[#b7860e]">₹{grandTotal.toLocaleString()}</span>
                </div>
                <p className="text-stone-400 text-xs mt-1">Incl. all taxes</p>
              </div>

              <button onClick={handleCheckout} className="btn-primary w-full justify-center text-lg py-4 mb-4 shadow-sm hover:shadow">
                Proceed to Checkout
                <ArrowRight className="w-5 h-5" />
              </button>

              <Link to="/shop" className="btn-secondary w-full justify-center py-3 text-sm">
                Continue Shopping
              </Link>

              <div className="mt-6 pt-4 border-t border-[#f0eae1] space-y-2">
                <p className="text-xs text-stone-600 flex items-center gap-2 font-medium">
                  <span className="text-[#b7860e] font-bold">✓</span> Secure UPI & Card payment
                </p>
                <p className="text-xs text-stone-600 flex items-center gap-2 font-medium">
                  <span className="text-[#b7860e] font-bold">✓</span> COD available on orders ≤ ₹5000
                </p>
                <p className="text-xs text-stone-600 flex items-center gap-2 font-medium">
                  <span className="text-[#b7860e] font-bold">✓</span> Easy 7-day returns
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
