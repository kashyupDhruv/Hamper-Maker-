import { useMemo, useState } from 'react';
import { RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { formatInr } from '../lib/pricing';
import type { Category, Product } from '../types/store';
import { ProductCard } from './ProductCard';

interface ShopViewProps {
  categories: Category[];
  products: Product[];
  selectedCategory: string;
  searchQuery: string;
  wishlistIds: number[];
  onCategoryChange: (slug: string) => void;
  onSearchChange: (q: string) => void;
  onToggleWishlist: (id: number) => void;
  onQuickView: (product: Product) => void;
  onViewProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
}

const OCCASIONS = [
  'All',
  'Birthday',
  'Anniversary',
  'Romantic',
  'Celebration',
  'Luxury',
  'Personalized',
  'Festival',
  'Best Friend',
];

export function ShopView({
  categories,
  products,
  selectedCategory,
  searchQuery,
  wishlistIds,
  onCategoryChange,
  onSearchChange,
  onToggleWishlist,
  onQuickView,
  onViewProduct,
  onAddToCart,
}: ShopViewProps) {
  const [occasion, setOccasion] = useState('All');
  const [maxPrice, setMaxPrice] = useState(10000);
  const [sortBy, setSortBy] = useState<'popular' | 'price_asc' | 'price_desc' | 'newest'>('popular');

  const filtered = useMemo(() => {
    let list = [...products];
    if (selectedCategory && selectedCategory !== 'all') {
      list = list.filter((p) => p.categorySlug === selectedCategory);
    }
    if (occasion !== 'All') {
      list = list.filter((p) => p.occasion.toLowerCase() === occasion.toLowerCase());
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.shortDescription.toLowerCase().includes(q) ||
          (p.categoryName || '').toLowerCase().includes(q) ||
          p.occasion.toLowerCase().includes(q),
      );
    }
    list = list.filter((p) => (p.discountPriceInr ?? p.priceInr) <= maxPrice);

    if (sortBy === 'price_asc') {
      list.sort((a, b) => (a.discountPriceInr ?? a.priceInr) - (b.discountPriceInr ?? b.priceInr));
    } else if (sortBy === 'price_desc') {
      list.sort((a, b) => (b.discountPriceInr ?? b.priceInr) - (a.discountPriceInr ?? a.priceInr));
    } else if (sortBy === 'newest') {
      list.sort((a, b) => Number(b.isNewArrival) - Number(a.isNewArrival) || b.id - a.id);
    } else {
      list.sort((a, b) => Number(b.isBestSeller) - Number(a.isBestSeller) || b.reviewCount - a.reviewCount);
    }
    return list;
  }, [products, selectedCategory, occasion, searchQuery, maxPrice, sortBy]);

  const resetFilters = () => {
    onCategoryChange('all');
    onSearchChange('');
    setOccasion('All');
    setMaxPrice(10000);
    setSortBy('popular');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-[#E9A8BA]/30">
        <div>
          <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#6E3A4D] mb-2">
            Luxury Gift Catalog
          </p>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-[#49363E]">
            {selectedCategory === 'all'
              ? 'All Curated Gift Hampers'
              : categories.find((c) => c.slug === selectedCategory)?.name || 'Gift Hampers'}
          </h1>
          <p className="text-sm text-[#49363E]/70 mt-2">
            Showing <span className="font-semibold text-[#49363E] tabular-nums">{filtered.length}</span> handcrafted hampers
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <label htmlFor="shop-search" className="sr-only">
              Search catalog
            </label>
            <Search className="w-4 h-4 text-[#49363E]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="shop-search"
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Filter by keyword..."
              className="pl-10 pr-4 py-2.5 rounded-full bg-white border border-[#E9A8BA]/50 text-sm text-[#49363E] focus:outline-none focus:border-[#6E3A4D] w-56 sm:w-64"
            />
          </div>

          <label htmlFor="shop-sort" className="sr-only">
            Sort hampers
          </label>
          <select
            id="shop-sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="px-4 py-2.5 rounded-full bg-white border border-[#E9A8BA]/50 text-sm font-medium text-[#49363E] focus:outline-none focus:border-[#6E3A4D]"
          >
            <option value="popular">Sort: Popularity</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="newest">Sort: New Arrivals</option>
          </select>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-3 bg-white rounded-2xl border border-[#E9A8BA]/30 p-5 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-bold text-[#49363E] inline-flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#D6B16D]" />
              Refine
            </h2>
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-semibold text-[#6E3A4D] hover:underline inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          </div>

          {/* Categories */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#49363E]/65 mb-2.5">
              Category
            </h3>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => onCategoryChange('all')}
                className={`w-full text-left px-3 py-2 rounded-xl text-sm transition-colors ${
                  selectedCategory === 'all'
                    ? 'bg-[#6E3A4D] text-white font-semibold'
                    : 'text-[#49363E] hover:bg-[#F8DDE5]/50'
                }`}
              >
                All Hampers
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onCategoryChange(cat.slug)}
                  className={`w-full text-left px-3 py-2 rounded-xl text-sm transition-colors ${
                    selectedCategory === cat.slug
                      ? 'bg-[#6E3A4D] text-white font-semibold'
                      : 'text-[#49363E] hover:bg-[#F8DDE5]/50'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          {/* Price Range */}
          <div>
            <div className="flex items-center justify-between text-xs mb-2">
              <label htmlFor="price-range-slider" className="font-semibold uppercase tracking-wider text-[#49363E]/65">
                Max Price
              </label>
              <span className="font-bold text-[#6E3A4D] tabular-nums">{formatInr(maxPrice)}</span>
            </div>
            <input
              id="price-range-slider"
              type="range"
              min={2000}
              max={10000}
              step={250}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-full accent-[#6E3A4D]"
            />
            <div className="flex justify-between text-[11px] text-[#49363E]/55 mt-1 tabular-nums">
              <span>₹2,000</span>
              <span>₹10,000</span>
            </div>
          </div>

          {/* Occasion */}
          <div>
            <label htmlFor="occasion-select" className="block text-xs font-semibold uppercase tracking-wider text-[#49363E]/65 mb-2">
              Occasion
            </label>
            <select
              id="occasion-select"
              value={occasion}
              onChange={(e) => setOccasion(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/50 text-sm text-[#49363E] focus:outline-none focus:border-[#6E3A4D]"
            >
              {OCCASIONS.map((occ) => (
                <option key={occ} value={occ}>
                  {occ === 'All' ? 'All Occasions' : occ}
                </option>
              ))}
            </select>
          </div>
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-9">
          {filtered.length === 0 ? (
            <div className="bg-white rounded-3xl border border-[#E9A8BA]/30 p-12 text-center">
              <h3 className="font-serif text-2xl font-bold text-[#49363E]">
                No hampers match your current filters
              </h3>
              <p className="text-sm text-[#49363E]/70 mt-2">
                Try broadening your price range or explore all curated collections.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-6 px-6 py-2.5 rounded-full bg-[#6E3A4D] text-white text-sm font-semibold hover:bg-[#582D3D]"
              >
                Clear All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {filtered.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  isWishlisted={wishlistIds.includes(product.id)}
                  onToggleWishlist={onToggleWishlist}
                  onQuickView={onQuickView}
                  onViewDetails={onViewProduct}
                  onAddToCart={onAddToCart}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
