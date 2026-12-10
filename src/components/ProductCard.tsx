import { useState } from 'react';
import { Check, Eye, Heart, ShoppingBag, Star } from 'lucide-react';
import { formatInr } from '../lib/pricing';
import type { Product } from '../types/store';
import { LuxuryImage } from './LuxuryImage';

interface ProductCardProps {
  product: Product;
  isWishlisted: boolean;
  onToggleWishlist: (productId: number) => void;
  onQuickView: (product: Product) => void;
  onViewDetails: (product: Product) => void;
  onAddToCart: (product: Product) => void;
}

export function ProductCard({
  product,
  isWishlisted,
  onToggleWishlist,
  onQuickView,
  onViewDetails,
  onAddToCart,
}: ProductCardProps) {
  const [justAdded, setJustAdded] = useState(false);

  const effectivePrice = product.discountPriceInr ?? product.priceInr;
  const hasDiscount =
    product.discountPriceInr !== null && product.discountPriceInr < product.priceInr;
  const savingsPercent = hasDiscount
    ? Math.round(((product.priceInr - effectivePrice) / product.priceInr) * 100)
    : 0;

  const handleAdd = () => {
    onAddToCart(product);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1200);
  };

  return (
    <article className="group bg-white rounded-2xl border border-[#E9A8BA]/25 shadow-[0_8px_30px_rgba(73,54,62,0.04)] hover:shadow-[0_14px_36px_rgba(110,58,77,0.10)] hover:-translate-y-0.5 transition-all duration-200 overflow-hidden flex flex-col">
      <div className="relative aspect-[4/3] bg-[#FFF9F5] overflow-hidden">
        <button
          type="button"
          onClick={() => onViewDetails(product)}
          aria-label={`View details for ${product.name}`}
          className="block w-full h-full text-left focus-visible:outline-2 focus-visible:outline-[#D6B16D]"
        >
          <LuxuryImage
            src={product.images[0] || ''}
            alt={product.name}
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
          />
        </button>

        {/* Top-right wishlist & quick view affordances */}
        <div className="absolute top-3 right-3 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => onToggleWishlist(product.id)}
            aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
            className={`w-9 h-9 rounded-full flex items-center justify-center backdrop-blur-md transition-colors ${
              isWishlisted
                ? 'bg-[#6E3A4D] text-white'
                : 'bg-white/90 text-[#49363E] hover:bg-[#F8DDE5]'
            }`}
          >
            <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => onQuickView(product)}
            aria-label={`Quick view ${product.name}`}
            className="w-9 h-9 rounded-full bg-white/90 text-[#49363E] hover:bg-[#F8DDE5] flex items-center justify-center backdrop-blur-md transition-colors"
          >
            <Eye className="w-4 h-4" />
          </button>
        </div>

        {/* Single subtle editorial label only when relevant */}
        {(product.isBestSeller || savingsPercent >= 15) && (
          <div className="absolute bottom-3 left-3 bg-[#FFF9F5]/92 backdrop-blur-sm px-2.5 py-1 rounded-md text-[11px] font-semibold tracking-wide text-[#6E3A4D]">
            {product.isBestSeller ? 'Bestseller' : `Save ${savingsPercent}%`}
          </div>
        )}
      </div>

      <div className="p-5 flex-1 flex flex-col">
        {/* Unboxed clean metadata */}
        <div className="flex items-center justify-between gap-2 text-xs text-[#49363E]/65 mb-1.5">
          <span className="truncate">
            {product.categoryName || 'Curated Hamper'} · {product.occasion}
          </span>
          <span className="inline-flex items-center gap-1 text-[#49363E] font-medium shrink-0 tabular-nums">
            <Star className="w-3.5 h-3.5 fill-[#D6B16D] text-[#D6B16D]" />
            {Number(product.rating).toFixed(1)}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onViewDetails(product)}
          className="text-left font-serif text-xl font-semibold text-[#49363E] hover:text-[#6E3A4D] transition-colors leading-snug line-clamp-2 mb-1.5"
        >
          {product.name}
        </button>

        <p className="text-xs sm:text-[13px] text-[#49363E]/70 line-clamp-2 mb-4 leading-relaxed">
          {product.shortDescription}
        </p>

        <div className="mt-auto pt-3 border-t border-[#F8DDE5] space-y-3">
          <div className="flex items-baseline justify-between gap-2 tabular-nums">
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-bold text-[#49363E]">{formatInr(effectivePrice)}</span>
              {hasDiscount && (
                <span className="text-xs text-[#49363E]/45 line-through">
                  {formatInr(product.priceInr)}
                </span>
              )}
            </div>
            {hasDiscount && (
              <span className="text-[11px] font-semibold text-[#2C6B4F]">
                {savingsPercent}% off
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onViewDetails(product)}
              className="px-3.5 py-2 rounded-full border border-[#E9A8BA]/70 text-xs font-semibold text-[#6E3A4D] hover:bg-[#F8DDE5]/45 transition-colors whitespace-nowrap shrink-0"
            >
              Details
            </button>
            <button
              type="button"
              onClick={handleAdd}
              disabled={product.stock <= 0}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
                justAdded
                  ? 'bg-[#D6B16D] text-[#49363E]'
                  : product.stock <= 0
                  ? 'bg-[#49363E]/15 text-[#49363E]/50 cursor-not-allowed'
                  : 'bg-[#6E3A4D] text-white hover:bg-[#582D3D]'
              }`}
            >
              {justAdded ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Added
                </>
              ) : (
                <>
                  <ShoppingBag className="w-3.5 h-3.5" />
                  {product.stock > 0 ? 'Add to Cart' : 'Sold Out'}
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
