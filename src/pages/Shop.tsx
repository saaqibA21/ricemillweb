// src/pages/Shop.tsx
import { useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import ProductCard from '../components/ui/ProductCard';
import { useProductsStore } from '../store/productsStore';

const sortOptions = [
  { value: 'default', label: 'Featured' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
  { value: 'rating', label: 'Top Rated' },
  { value: 'name', label: 'Name A–Z' },
];

export default function Shop() {
  const { products, varieties, hasLoadedFromServer } = useProductsStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || '');
  const [selectedVariety, setSelectedVariety] = useState(searchParams.get('variety') || 'All');
  const [sortBy, setSortBy] = useState('default');
  const [showFilters, setShowFilters] = useState(false);

  const filtered = useMemo(() => {
    let list = [...products];

    // Filter by search
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.variety.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
      );
    }

    // Filter by variety
    if (selectedVariety !== 'All') {
      list = list.filter((p) => p.variety === selectedVariety);
    }

    // Sort
    switch (sortBy) {
      case 'price-asc':
        list.sort((a, b) => a.prices[0].price - b.prices[0].price);
        break;
      case 'price-desc':
        list.sort((a, b) => b.prices[0].price - a.prices[0].price);
        break;
      case 'rating':
        list.sort((a, b) => b.rating - a.rating);
        break;
      case 'name':
        list.sort((a, b) => a.name.localeCompare(b.name));
        break;
    }

    return list;
  }, [products, searchQuery, selectedVariety, sortBy]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchParams(searchQuery ? { search: searchQuery } : {});
  };

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedVariety('All');
    setSortBy('default');
    setSearchParams({});
  };

  const isFiltered = searchQuery || selectedVariety !== 'All' || sortBy !== 'default';

  return (
    <main className="pt-24 pb-20 min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-10">
          <p className="section-subtitle">Our Collection</p>
          <h1 className="section-title">Shop Rice</h1>
          <div className="gold-divider mt-4" />
        </div>

        {/* Variety tabs */}
        <div className="flex gap-2 sm:gap-3 overflow-x-auto pb-3 mb-6 scroll-touch scrollbar-hide -mx-4 px-4 sm:mx-0 sm:px-0">
          {['All', ...varieties].map((v) => (
            <button
              key={v}
              onClick={() => setSelectedVariety(v)}
              className={`whitespace-nowrap px-4 sm:px-5 py-2 sm:py-2.5 rounded-full text-xs sm:text-sm font-semibold border transition-all shrink-0 active:scale-95 ${
                selectedVariety === v
                  ? 'bg-[#d4a017] text-[#1c1917] border-[#d4a017] shadow-sm font-bold'
                  : 'border-[#e8e2d5] bg-white text-stone-600 hover:border-[#d4a017] hover:text-[#b7860e] shadow-sm'
              }`}
            >
              {v}
            </button>
          ))}
        </div>

        {/* Search + Sort Bar */}
        <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 mb-8">
          <form onSubmit={handleSearch} className="flex gap-2 flex-1">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
              <input
                type="text"
                placeholder="Search rice varieties..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="input pl-10 text-base py-3 bg-white"
              />
            </div>
            <button type="submit" className="btn-primary px-5 py-3 shrink-0 shadow-sm hover:shadow">
              Search
            </button>
          </form>

          <div className="flex gap-2.5 items-center w-full sm:w-auto">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="input py-3 pr-8 cursor-pointer text-base flex-1 sm:flex-none bg-white text-[#1c1917]"
            >
              {sortOptions.map((o) => (
                <option key={o.value} value={o.value} className="bg-white text-[#1c1917]">
                  {o.label}
                </option>
              ))}
            </select>
            {isFiltered && (
              <button
                onClick={clearFilters}
                className="flex items-center gap-1 text-sm font-semibold text-[#b7860e] border border-[#d4a017] px-3.5 py-3 rounded-xl hover:bg-[#fefce8] active:scale-95 transition-all whitespace-nowrap shrink-0 bg-white"
              >
                <X className="w-4 h-4" /> Clear
              </button>
            )}
          </div>
        </div>

        {/* Results count */}
        <p className="text-stone-500 text-sm mb-6 font-medium">
          {!hasLoadedFromServer && products.length === 0 ? (
            'Loading latest rice catalog...'
          ) : (
            <>
              Showing {filtered.length} product{filtered.length !== 1 ? 's' : ''}
              {selectedVariety !== 'All' && ` in ${selectedVariety}`}
              {searchQuery && ` for "${searchQuery}"`}
            </>
          )}
        </p>

        {/* Product Grid */}
        {!hasLoadedFromServer && products.length === 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="card bg-white animate-pulse overflow-hidden">
                <div className="aspect-[4/3] bg-stone-200" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-24 bg-stone-200 rounded" />
                  <div className="h-5 w-3/4 bg-stone-200 rounded" />
                  <div className="h-4 w-full bg-stone-200 rounded" />
                  <div className="h-6 w-1/3 bg-stone-200 rounded pt-2" />
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        ) : (
          <div className="text-center py-20 bg-white rounded-2xl border border-[#e8e2d5] shadow-sm">
            <div className="text-6xl mb-4">🌾</div>
            <h3 className="font-serif text-2xl text-[#1c1917] mb-2 font-bold">No products found</h3>
            <p className="text-stone-500 mb-6">Try adjusting your search or filters.</p>
            <button onClick={clearFilters} className="btn-primary shadow-sm">
              Clear Filters
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
