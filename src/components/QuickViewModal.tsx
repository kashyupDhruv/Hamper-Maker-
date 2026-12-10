import { useState } from 'react';
import { Heart, ShoppingBag, Star, X } from 'lucide-react';
import { formatInr } from '../lib/pricing';
import type { Product } from '../types/store';
import { LuxuryImage } from './LuxuryImage';

interface QuickViewModalProps {
  product: Product | null;
  isWishlisted: boolean;
  onClose: () => void;
  onToggleWishlist: (id: number) => void;
  onAddToCart: (product: Product, sizeLabel: string, quantity: number) => void;
  onViewFullDetails: (product: Product) => void;
}

export function QuickViewModal({
  product,
  isWishlisted,
  onClose,
  onToggleWishlist,
  onAddToCart,
  onViewFullDetails,
}: QuickViewModalProps) {
  const [selectedSize, setSelectedSize] = useState(0);
  const [quantity, setQuantity] = useState(1);

  if (!product) return null;

  const sizes = product.sizes.length ? product.sizes : [{ label: 'Classic Box', priceDelta: 0 }];
  const activeSize = sizes[selectedSize] || sizes[0];
  const basePrice = product.discountPriceInr ?? product.priceInr;
  const finalPrice = basePrice + activeSize.priceDelta;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Quick view ${product.name}`}
      className="fixed inset-0 z-50 bg-[#49363E]/50 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="bg-[#FFF9F5] rounded-3xl max-w-3xl w-full overflow-hidden shadow-2xl border border-[#E9A8BA]/40 grid grid-cols-1 md:grid-cols-2">
        <div className="aspect-[4/3] md:aspect-auto bg-[#F8DDE5]/30 relative">
          <LuxuryImage
            src={product.images[0] || ''}
            alt={product.name}
            className="w-full h-full object-cover"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick view"
            className="md:hidden absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 text-[#49363E] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 sm:p-7 flex flex-col">
          <div className="flex items-start justify-between gap-4">
            <div className="text-xs text-[#49363E]/65">
              {product.categoryName} · {product.occasion}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close quick view"
              className="hidden md:flex w-8 h-8 rounded-full hover:bg-[#F8DDE5] text-[#49363E] items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <h2 className="font-serif text-2xl font-bold text-[#49363E] mt-1">{product.name}</h2>

          <div className="flex items-center gap-3 mt-2 text-xs text-[#49363E]/70">
            <span className="inline-flex items-center gap-1 font-semibold text-[#49363E] tabular-nums">
              <Star className="w-3.5 h-3.5 fill-[#D6B16D] text-[#D6B16D]" />
              {Number(product.rating).toFixed(1)}
            </span>
            <span>·</span>
            <span>{product.reviewCount} verified reviews</span>
            <span>·</span>
            <span>{product.stock > 0 ? 'In Stock' : 'Out of Stock'}</span>
          </div>

          <div className="flex items-baseline gap-2.5 mt-4 tabular-nums">
            <span className="text-2xl font-bold text-[#6E3A4D]">{formatInr(finalPrice)}</span>
            {product.discountPriceInr && product.discountPriceInr < product.priceInr && (
              <span className="text-sm text-[#49363E]/45 line-through">
                {formatInr(product.priceInr + activeSize.priceDelta)}
              </span>
            )}
          </div>

          <p className="text-sm text-[#49363E]/75 mt-3 leading-relaxed line-clamp-3">
            {product.description}
          </p>

          <div className="mt-4">
            <span className="block text-xs font-semibold text-[#49363E] mb-2">Select Edition</span>
            <div className="flex flex-wrap gap-2">
              {sizes.map((s, idx) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => setSelectedSize(idx)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    idx === selectedSize
                      ? 'bg-[#6E3A4D] text-white border-[#6E3A4D]'
                      : 'bg-white text-[#49363E] border-[#E9A8BA]/60 hover:border-[#6E3A4D]'
                  }`}
                >
                  {s.label} {s.priceDelta > 0 ? `(+${formatInr(s.priceDelta)})` : ''}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 flex items-center gap-3">
            <div className="inline-flex items-center border border-[#E9A8BA]/60 rounded-full bg-white">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="px-3 py-2 text-sm font-semibold text-[#49363E]"
              >
                −
              </button>
              <span className="px-2 text-sm font-semibold tabular-nums">{quantity}</span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                className="px-3 py-2 text-sm font-semibold text-[#49363E]"
              >
                +
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                onAddToCart(product, activeSize.label, quantity);
                onClose();
              }}
              className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-5 rounded-full bg-[#6E3A4D] text-white text-sm font-semibold hover:bg-[#582D3D] transition-colors"
            >
              <ShoppingBag className="w-4 h-4" />
              Add to Cart
            </button>

            <button
              type="button"
              onClick={() => onToggleWishlist(product.id)}
              aria-label="Toggle wishlist"
              className={`p-2.5 rounded-full border transition-colors ${
                isWishlisted
                  ? 'bg-[#6E3A4D] text-white border-[#6E3A4D]'
                  : 'bg-white text-[#49363E] border-[#E9A8BA]'
              }`}
            >
              <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onViewFullDetails(product);
            }}
            className="mt-4 text-xs font-semibold text-[#6E3A4D] hover:underline text-left"
          >
            Personalize recipient name, message & delivery date →
          </button>
        </div>
      </div>
    </div>
  );
}
