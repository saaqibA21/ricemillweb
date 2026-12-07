// src/pages/ProductDetail.tsx
import { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ShoppingCart, Star, Check, Truck, Shield, Award } from 'lucide-react';
import { useProductsStore } from '../store/productsStore';
import { useCartStore } from '../store/cartStore';
import { useTranslation } from '../store/languageStore';
import { PriceOption } from '../types';
import toast from 'react-hot-toast';

export default function ProductDetail() {
  const { slug } = useParams<{ slug: string }>();
  const products = useProductsStore((s) => s.products);
  const hasLoadedFromServer = useProductsStore((s) => s.hasLoadedFromServer);
  const product = products.find((p) => p.slug === slug);
  const addItem = useCartStore((s) => s.addItem);
  const { t, lang } = useTranslation();
  const isTa = lang === 'ta';

  const [selectedWeight, setSelectedWeight] = useState<PriceOption>(
    product?.prices[0] || { weight: '1 kg', weightKg: 1, price: 0 }
  );
  const [quantity, setQuantity] = useState(1);
  const [activeImg, setActiveImg] = useState(0);
  const prevSlugRef = useRef<string | undefined>(slug);

  // Keep selectedWeight synchronized whenever product data loads from server or slug changes
  useEffect(() => {
    if (!product || !product.prices?.length) return;
    const isSlugChanged = prevSlugRef.current !== slug;
    prevSlugRef.current = slug;
    setSelectedWeight((prev) => {
      if (isSlugChanged) return product.prices[0];
      return product.prices.find((p) => p.weight === prev.weight) || product.prices[0];
    });
    if (isSlugChanged) {
      setActiveImg(0);
      setQuantity(1);
    }
  }, [product, slug]);

  if (!hasLoadedFromServer && !product) {
    return (
      <main className="pt-24 pb-20 min-h-screen">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 animate-pulse">
          <div className="h-4 w-48 bg-stone-200 rounded mb-8" />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
            <div className="aspect-square rounded-2xl bg-stone-200 border border-[#e8e2d5]" />
            <div className="space-y-4 py-2">
              <div className="h-4 w-28 bg-stone-200 rounded" />
              <div className="h-10 w-3/4 bg-stone-200 rounded" />
              <div className="h-20 w-full bg-stone-200 rounded" />
              <div className="h-12 w-40 bg-stone-200 rounded" />
              <div className="h-12 w-full bg-stone-200 rounded" />
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (!product) {
    return (
      <main className="pt-24 pb-20 min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-6xl mb-4">🌾</div>
          <h2 className="font-serif text-3xl text-[#1c1917] mb-4">Product not found</h2>
          <Link to="/shop" className="btn-primary">Back to Shop</Link>
        </div>
      </main>
    );
  }

  // Always derive the active price option directly from the current product.prices array
  const activeWeight =
    product.prices.find((p) => p.weight === selectedWeight.weight) ||
    product.prices[0] ||
    selectedWeight;

  const displayName = isTa && product.nameTa ? product.nameTa : product.name;
  const displayVariety = isTa && product.varietyTa ? product.varietyTa : product.variety;
  const displayDesc = isTa && product.longDescriptionTa ? product.longDescriptionTa : product.longDescription;

  const handleAddToCart = () => {
    if (!hasLoadedFromServer) {
      toast('Fetching latest live rate, please wait a moment...');
      return;
    }
    addItem(product, activeWeight, quantity);
    toast.success(`${displayName} கூடையில் சேர்க்கப்பட்டது!`, {
      style: { background: '#ffffff', color: '#1c1917', border: '1px solid #d4a017' },
      iconTheme: { primary: '#d4a017', secondary: '#ffffff' },
    });
  };

  const discount = activeWeight.originalPrice
    ? Math.round(
        ((activeWeight.originalPrice - activeWeight.price) / activeWeight.originalPrice) * 100
      )
    : null;

  return (
    <main className="pt-24 pb-20 min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-sm text-stone-500 mb-8 font-medium">
          <Link to="/" className="hover:text-[#b7860e] transition-colors">{t('nav.about', 'Home')}</Link>
          <span>/</span>
          <Link to="/shop" className="hover:text-[#b7860e] transition-colors">{t('nav.shop', 'Shop')}</Link>
          <span>/</span>
          <span className="text-[#1c1917] font-semibold">{displayName}</span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
          {/* Images */}
          <div>
            <div className="aspect-square rounded-2xl overflow-hidden bg-[#faf8f5] border border-[#e8e2d5] mb-4 shadow-sm">
              <img
                src={activeImg === 0 ? (product.image || product.images[0]) : (product.images[activeImg] || product.image)}
                alt={displayName}
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).src =
                    'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="600" height="600" fill="%23faf8f5"%3E%3Crect width="600" height="600"/%3E%3Ctext x="50%25" y="50%25" font-size="80" fill="%23d4a017" text-anchor="middle" dominant-baseline="middle"%3E🌾%3C/text%3E%3C/svg%3E';
                }}
              />
            </div>
            {product.images.length > 1 && (
              <div className="flex gap-3">
                {product.images.map((img, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveImg(i)}
                    className={`w-20 h-20 rounded-xl overflow-hidden border-2 transition-all shadow-sm ${
                      activeImg === i ? 'border-[#d4a017] ring-1 ring-[#d4a017]' : 'border-[#e8e2d5] hover:border-[#d4a017]/70'
                    }`}
                  >
                    <img src={img} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Details */}
          <div>
            <span className="text-[#b7860e] font-bold text-xs sm:text-sm uppercase tracking-widest mb-1.5 block">
              {displayVariety}
            </span>
            <h1 className="font-serif text-2xl sm:text-3xl md:text-4xl font-bold text-[#1c1917] mb-3 leading-tight">
              {displayName}
            </h1>

            {/* Rating */}
            <div className="flex items-center gap-2 mb-4">
              <div className="flex">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    className={`w-4 h-4 sm:w-5 sm:h-5 ${
                      s <= Math.floor(product.rating)
                        ? 'text-[#d4a017] fill-current'
                        : 'text-stone-300'
                    }`}
                  />
                ))}
              </div>
              <span className="text-stone-600 text-xs sm:text-sm font-medium">
                {product.rating} ({product.reviews} reviews)
              </span>
            </div>

            {/* Badges */}
            <div className="flex flex-wrap gap-2 mb-5">
              {(Array.isArray(product.badges) ? product.badges : []).map((b) => (
                <span key={b} className="badge badge-gold text-xs shadow-sm">
                  {b}
                </span>
              ))}
            </div>

            <p className="text-stone-700 text-sm sm:text-base leading-relaxed mb-6">{displayDesc}</p>

            {/* Grain specs */}
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3 mb-6">
              {[
                { label: 'Grain Length', value: product.grainLength },
                { label: 'Aroma', value: product.aroma },
                { label: 'Moisture', value: product.moisture },
                { label: 'Cook Time', value: product.cookingTime },
              ].map(({ label, value }) => (
                <div key={label} className="bg-white rounded-xl px-3.5 py-2.5 sm:px-4 sm:py-3 border border-[#e8e2d5] shadow-sm">
                  <div className="text-[11px] sm:text-xs text-stone-500 font-medium mb-0.5">{label}</div>
                  <div className="text-[#1c1917] text-xs sm:text-sm font-bold">{value}</div>
                </div>
              ))}
            </div>

            {/* Best For */}
            <div className="mb-6">
              <p className="text-stone-600 text-xs sm:text-sm mb-2 font-semibold">Best For:</p>
              <div className="flex flex-wrap gap-2">
                {product.bestFor.map((b) => (
                  <span key={b} className="flex items-center gap-1 text-xs text-[#166534] bg-[#ecfdf5] border border-[#a7f3d0] px-3 py-1.5 rounded-full font-semibold">
                    <Check className="w-3 h-3 stroke-[3]" /> {b}
                  </span>
                ))}
              </div>
            </div>

            {/* Weight Selector */}
            <div className="mb-6">
              <p className="label text-sm">Select Pack Size</p>
              <div className="flex flex-wrap gap-2.5 sm:gap-3">
                {product.prices.map((p) => (
                  <button
                    key={p.weight}
                    onClick={() => setSelectedWeight(p)}
                    className={`px-4 py-2.5 rounded-xl border text-sm font-semibold transition-all active:scale-95 ${
                      activeWeight.weight === p.weight
                        ? 'bg-[#d4a017] border-[#d4a017] text-[#1c1917] font-bold shadow-sm ring-1 ring-[#d4a017]'
                        : 'border-[#e8e2d5] bg-white text-stone-700 hover:border-[#d4a017] hover:bg-[#faf8f5]'
                    }`}
                  >
                    {p.weight}
                  </button>
                ))}
              </div>
            </div>

            {/* Price */}
            <div className="mb-6">
              {!hasLoadedFromServer ? (
                <div className="text-stone-500 text-sm font-medium py-3">Loading live price...</div>
              ) : (
                <>
                  <div className="flex items-baseline gap-2.5 sm:gap-3">
                    <span className="text-[#b7860e] font-bold text-3xl sm:text-4xl">
                      ₹{activeWeight.price.toLocaleString()}
                    </span>
                    {activeWeight.originalPrice && (
                      <span className="text-stone-400 text-lg sm:text-xl line-through">
                        ₹{activeWeight.originalPrice.toLocaleString()}
                      </span>
                    )}
                    {discount && (
                      <span className="badge bg-[#d4a017] text-[#1c1917] text-xs sm:text-sm font-bold shadow-sm">
                        {discount}% OFF
                      </span>
                    )}
                  </div>
                  <p className="text-stone-500 text-xs sm:text-sm mt-1 font-medium">
                    Per {activeWeight.weight} · Incl. all taxes
                  </p>
                </>
              )}
            </div>

            {/* Quantity + Add to Cart */}
            <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 mb-6">
              <div className="flex items-center justify-between sm:justify-start border border-[#e8e2d5] rounded-xl overflow-hidden bg-white w-full sm:w-auto shadow-sm">
                <button
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  className="w-14 sm:w-12 h-12 flex items-center justify-center text-[#1c1917] hover:bg-[#faf8f5] active:bg-[#f5f2eb] transition-colors text-2xl"
                  aria-label="Decrease quantity"
                >
                  −
                </button>
                <span className="w-14 sm:w-12 text-center text-[#1c1917] font-bold text-base">{quantity}</span>
                <button
                  onClick={() => setQuantity(quantity + 1)}
                  className="w-14 sm:w-12 h-12 flex items-center justify-center text-[#1c1917] hover:bg-[#faf8f5] active:bg-[#f5f2eb] transition-colors text-2xl"
                  aria-label="Increase quantity"
                >
                  +
                </button>
              </div>
              <button
                onClick={handleAddToCart}
                disabled={!hasLoadedFromServer}
                className="btn-primary flex-1 justify-center text-base sm:text-lg py-3.5 sm:py-3 shadow-sm hover:shadow active:scale-[0.99] disabled:opacity-60 disabled:cursor-wait"
              >
                <ShoppingCart className="w-5 h-5 stroke-[2.5]" />
                {hasLoadedFromServer ? 'Add to Cart' : 'Loading Rate...'}
              </button>
            </div>

            {/* Trust badges */}
            <div className="grid grid-cols-3 gap-2 sm:gap-3 pt-4 border-t border-[#e8e2d5]">
              {[
                { Icon: Truck, text: '1,228+ Parcel Counters' },
                { Icon: Shield, text: '100% pure quality' },
                { Icon: Award, text: 'FSSAI certified' },
              ].map(({ Icon, text }) => (
                <div key={text} className="flex flex-col items-center text-center gap-1 p-2.5 rounded-xl bg-white border border-[#e8e2d5] shadow-sm">
                  <Icon className="w-4 h-4 sm:w-5 sm:h-5 text-[#b7860e]" />
                  <span className="text-stone-600 text-[10px] sm:text-xs font-semibold leading-tight">{text}</span>
                </div>
              ))}
            </div>

            {/* Wholesale notice */}
            {product.isWholesaleAvailable && (
              <div className="mt-4 bg-[#fefce8] border border-[#fde68a] rounded-xl p-4 shadow-sm">
                <p className="text-[#166534] text-sm font-bold mb-1">
                  ✓ Wholesale pricing available
                </p>
                <p className="text-stone-600 text-xs">
                  Minimum order: {product.minWholesaleQty} kg.{' '}
                  <Link to="/wholesale" className="text-[#b7860e] font-bold underline">
                    Get a quote →
                  </Link>
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
