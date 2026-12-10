import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  Heart,
  MapPin,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
  ZoomIn,
} from 'lucide-react';
import { SEED_REVIEWS } from '../data/catalogSeed';
import { authFetch } from '../lib/firebase';
import { checkPincodeServiceability, formatInr, type PincodeServiceability } from '../lib/pricing';
import type { Product, ReviewItem, UserProfile } from '../types/store';
import { LuxuryImage } from './LuxuryImage';
import { ProductCard } from './ProductCard';

interface ProductDetailViewProps {
  product: Product;
  allProducts: Product[];
  wishlistIds: number[];
  user: UserProfile | null;
  onBackToShop: () => void;
  onToggleWishlist: (id: number) => void;
  onViewProduct: (product: Product) => void;
  onQuickView: (product: Product) => void;
  onAddConfiguredToCart: (payload: {
    product: Product;
    sizeLabel: string;
    unitPriceInr: number;
    quantity: number;
    recipientName: string;
    personalMessage: string;
    deliveryDate: string;
    selectedCustomOptions: string[];
  }, goToCheckout?: boolean) => void;
  onOpenAccount: () => void;
}

export function ProductDetailView({
  product,
  allProducts,
  wishlistIds,
  user,
  onBackToShop,
  onToggleWishlist,
  onViewProduct,
  onQuickView,
  onAddConfiguredToCart,
  onOpenAccount,
}: ProductDetailViewProps) {
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [zoomPos, setZoomPos] = useState({ x: 50, y: 50 });

  const sizes = product.sizes.length ? product.sizes : [{ label: 'Classic Box', priceDelta: 0 }];
  const [sizeIdx, setSizeIdx] = useState(0);
  const [selectedCustom, setSelectedCustom] = useState<string[]>([]);
  const [recipientName, setRecipientName] = useState('');
  const [personalMessage, setPersonalMessage] = useState('');
  const [deliveryDate, setDeliveryDate] = useState(() => {
    const d = new Date(Date.now() + 2 * 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [quantity, setQuantity] = useState(1);

  const [pincode, setPincode] = useState('');
  const [pincodeResult, setPincodeResult] = useState<PincodeServiceability | null>(null);
  const [checkingPin, setCheckingPin] = useState(false);

  const [productReviews, setProductReviews] = useState<ReviewItem[]>([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewLocation, setReviewLocation] = useState('Mumbai');
  const [reviewPhoto, setReviewPhoto] = useState('');
  const [reviewMsg, setReviewMsg] = useState('');

  useEffect(() => {
    setActiveImgIdx(0);
    setSizeIdx(0);
    setQuantity(1);
    setZoomed(false);
    setProductReviews(SEED_REVIEWS.filter((r) => r.productId === product.id));
    fetch(`/api/products/${encodeURIComponent(product.slug)}`)
      .then((r) => {
        const ct = r.headers.get('content-type') || '';
        return r.ok && ct.includes('application/json') ? r.json() : null;
      })
      .then((data) => {
        if (data?.reviews) setProductReviews(data.reviews);
      })
      .catch(() => {});
  }, [product.id, product.slug]);

  const activeSize = sizes[sizeIdx] || sizes[0];
  const basePrice = product.discountPriceInr ?? product.priceInr;
  const unitPrice = basePrice + activeSize.priceDelta;
  const comparePrice = product.priceInr + activeSize.priceDelta;
  const isWishlisted = wishlistIds.includes(product.id);
  const related = allProducts.filter((p) => p.id !== product.id).slice(0, 3);

  const handleCheckPincode = async () => {
    setCheckingPin(true);
    try {
      const res = await fetch(`/api/pincode/${encodeURIComponent(pincode.trim())}`);
      const ct = res.headers.get('content-type') || '';
      if (!res.ok || !ct.includes('application/json')) {
        setPincodeResult(checkPincodeServiceability(pincode.trim()));
      } else {
        const data = (await res.json()) as PincodeServiceability;
        setPincodeResult(data);
      }
    } catch {
      setPincodeResult(checkPincodeServiceability(pincode.trim()));
    } finally {
      setCheckingPin(false);
    }
  };

  const toggleCustomOption = (opt: string) => {
    setSelectedCustom((prev) =>
      prev.includes(opt) ? prev.filter((item) => item !== opt) : [...prev, opt],
    );
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || file.size > 1_500_000) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setReviewPhoto(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewMsg('');
    try {
      const res = await authFetch('/api/reviews', {
        method: 'POST',
        body: JSON.stringify({
          productId: product.id,
          rating: reviewRating,
          comment: reviewComment,
          authorLocation: reviewLocation,
          photoUrl: reviewPhoto,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setReviewMsg(data.error || 'Could not submit review.');
        return;
      }
      setProductReviews((prev) => [data.review, ...prev]);
      setReviewComment('');
      setReviewPhoto('');
      setReviewMsg('Thank you! Your verified review has been published.');
    } catch {
      setReviewMsg('Please sign in to submit a verified review.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-16">
      <button
        type="button"
        onClick={onBackToShop}
        className="inline-flex items-center gap-2 text-sm font-medium text-[#6E3A4D] hover:underline"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Curated Hampers
      </button>

      {/* Main Split: Sticky Gallery Left + Contiguous Purchase Module Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Image Gallery with Interactive Zoom */}
        <div className="lg:col-span-6 lg:sticky lg:top-28 space-y-4">
          <div
            onClick={() => setZoomed((z) => !z)}
            onMouseMove={(e) => {
              if (!zoomed) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const x = ((e.clientX - rect.left) / rect.width) * 100;
              const y = ((e.clientY - rect.top) / rect.height) * 100;
              setZoomPos({ x, y });
            }}
            onMouseLeave={() => setZoomed(false)}
            className="relative aspect-[4/3] rounded-3xl overflow-hidden bg-white border border-[#E9A8BA]/35 shadow-[0_14px_40px_rgba(73,54,62,0.08)] cursor-zoom-in"
          >
            <img
              src={product.images[activeImgIdx] || product.images[0] || ''}
              alt={product.name}
              referrerPolicy="no-referrer"
              style={
                zoomed
                  ? { transform: 'scale(1.85)', transformOrigin: `${zoomPos.x}% ${zoomPos.y}%` }
                  : undefined
              }
              className="w-full h-full object-cover transition-transform duration-200"
            />
            <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 bg-white/90 backdrop-blur-sm text-[#49363E] text-xs font-medium px-3 py-1.5 rounded-full">
              <ZoomIn className="w-3.5 h-3.5" />
              {zoomed ? 'Click to reset' : 'Click to zoom'}
            </span>
          </div>

          {product.images.length > 1 && (
            <div className="grid grid-cols-4 gap-3">
              {product.images.map((img, i) => (
                <button
                  key={`${img}-${i}`}
                  type="button"
                  onClick={() => setActiveImgIdx(i)}
                  aria-label={`Show image ${i + 1}`}
                  className={`aspect-[4/3] rounded-xl overflow-hidden border-2 transition-all ${
                    i === activeImgIdx
                      ? 'border-[#6E3A4D] shadow-sm'
                      : 'border-transparent opacity-75 hover:opacity-100'
                  }`}
                >
                  <LuxuryImage src={img} alt={`${product.name} view ${i + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Contiguous Purchase Module */}
        <div className="lg:col-span-6 bg-white rounded-3xl border border-[#E9A8BA]/30 p-6 sm:p-8 shadow-[0_12px_36px_rgba(73,54,62,0.04)] space-y-6">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs text-[#49363E]/65">
              <span>
                {product.categoryName} · {product.occasion}
              </span>
              <span className="inline-flex items-center gap-1 text-[#49363E] font-semibold tabular-nums">
                <Star className="w-3.5 h-3.5 fill-[#D6B16D] text-[#D6B16D]" />
                {Number(product.rating).toFixed(1)} ({product.reviewCount} reviews)
              </span>
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#49363E] mt-2 leading-tight">
              {product.name}
            </h1>
            <div className="flex items-baseline gap-3 mt-4 tabular-nums">
              <span className="text-3xl font-bold text-[#6E3A4D]">{formatInr(unitPrice)}</span>
              {comparePrice > unitPrice && (
                <>
                  <span className="text-base text-[#49363E]/45 line-through">
                    {formatInr(comparePrice)}
                  </span>
                  <span className="text-xs font-semibold text-[#2C6B4F]">
                    Save {formatInr(comparePrice - unitPrice)}
                  </span>
                </>
              )}
            </div>
            <p className="text-xs text-[#49363E]/60 mt-1">
              Inclusive of luxury satin packaging & taxes · {product.stock} ready to dispatch
            </p>
          </div>

          <p className="text-sm sm:text-[15px] text-[#49363E]/80 leading-relaxed">
            {product.description}
          </p>

          {/* Size Selection */}
          <div>
            <span className="block text-xs font-semibold uppercase tracking-wider text-[#49363E]/70 mb-2">
              Choose Hamper Size / Edition
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {sizes.map((s, idx) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => setSizeIdx(idx)}
                  className={`text-left px-4 py-3 rounded-xl border text-xs sm:text-sm transition-all ${
                    idx === sizeIdx
                      ? 'border-[#6E3A4D] bg-[#F8DDE5]/35 text-[#49363E] font-semibold'
                      : 'border-[#E9A8BA]/40 bg-[#FFF9F5] text-[#49363E]/80 hover:border-[#6E3A4D]'
                  }`}
                >
                  <div>{s.label}</div>
                  <div className="text-xs text-[#6E3A4D] tabular-nums mt-0.5">
                    {s.priceDelta > 0 ? `+${formatInr(s.priceDelta)}` : 'Included'}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Available Customization Options */}
          {product.customOptions.length > 0 && (
            <div>
              <span className="block text-xs font-semibold uppercase tracking-wider text-[#49363E]/70 mb-2">
                Complimentary Personalization Touches
              </span>
              <div className="flex flex-wrap gap-2">
                {product.customOptions.map((opt) => {
                  const active = selectedCustom.includes(opt);
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => toggleCustomOption(opt)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border transition-colors ${
                        active
                          ? 'bg-[#6E3A4D] text-white border-[#6E3A4D]'
                          : 'bg-[#FFF9F5] text-[#49363E] border-[#E9A8BA]/50 hover:border-[#6E3A4D]'
                      }`}
                    >
                      {active && <Check className="w-3.5 h-3.5" />}
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Recipient Name, Personal Message & Delivery Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pdp-recipient" className="block text-xs font-semibold text-[#49363E] mb-1.5">
                Recipient Name
              </label>
              <input
                id="pdp-recipient"
                type="text"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="e.g. Aanya"
                className="w-full px-4 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm text-[#49363E] focus:outline-none focus:border-[#6E3A4D]"
              />
            </div>

            <div>
              <label htmlFor="pdp-delivery-date" className="block text-xs font-semibold text-[#49363E] mb-1.5">
                Preferred Delivery Date
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-[#6E3A4D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="pdp-delivery-date"
                  type="date"
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm text-[#49363E] focus:outline-none focus:border-[#6E3A4D]"
                />
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="pdp-message" className="block text-xs font-semibold text-[#49363E] mb-1.5">
              Personalized Calligraphy Card Message
            </label>
            <textarea
              id="pdp-message"
              rows={2}
              value={personalMessage}
              onChange={(e) => setPersonalMessage(e.target.value)}
              placeholder="Write a heartfelt note to be hand-calligraphed on cream stationery..."
              className="w-full px-4 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm text-[#49363E] focus:outline-none focus:border-[#6E3A4D]"
            />
          </div>

          {/* Delivery Pincode Checker */}
          <div className="rounded-2xl bg-[#FFF9F5] border border-[#E9A8BA]/35 p-4 space-y-2.5">
            <label htmlFor="pdp-pincode" className="text-xs font-semibold text-[#49363E] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#6E3A4D]" />
              Check Delivery Availability & Estimated Arrival
            </label>
            <div className="flex gap-2">
              <input
                id="pdp-pincode"
                type="text"
                maxLength={6}
                value={pincode}
                onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter 6-digit pincode (e.g. 400001)"
                className="flex-1 px-3.5 py-2 rounded-xl bg-white border border-[#E9A8BA]/60 text-sm text-[#49363E] tabular-nums focus:outline-none focus:border-[#6E3A4D]"
              />
              <button
                type="button"
                onClick={handleCheckPincode}
                disabled={checkingPin}
                className="px-4 py-2 rounded-xl bg-[#49363E] text-white text-xs font-semibold hover:bg-[#6E3A4D] transition-colors whitespace-nowrap"
              >
                {checkingPin ? 'Checking...' : 'Check'}
              </button>
            </div>
            {pincodeResult && (
              <p
                className={`text-xs font-medium ${
                  pincodeResult.serviceable ? 'text-[#2C6B4F]' : 'text-[#A63446]'
                }`}
              >
                {pincodeResult.message}
              </p>
            )}
          </div>

          {/* Quantity + Add to Cart + Buy Now */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <div className="inline-flex items-center border border-[#E9A8BA]/70 rounded-full bg-[#FFF9F5]">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="px-3.5 py-3 text-sm font-bold text-[#49363E]"
              >
                −
              </button>
              <span className="px-3 text-sm font-bold tabular-nums">{quantity}</span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQuantity((q) => Math.min(product.stock || 10, q + 1))}
                className="px-3.5 py-3 text-sm font-bold text-[#49363E]"
              >
                +
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                onAddConfiguredToCart(
                  {
                    product,
                    sizeLabel: activeSize.label,
                    unitPriceInr: unitPrice,
                    quantity,
                    recipientName,
                    personalMessage,
                    deliveryDate,
                    selectedCustomOptions: selectedCustom,
                  },
                  false,
                )
              }
              className="flex-1 inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-full bg-[#6E3A4D] text-white text-sm font-semibold hover:bg-[#582D3D] transition-colors whitespace-nowrap"
            >
              <ShoppingBag className="w-4 h-4" />
              Add to Cart
            </button>

            <button
              type="button"
              onClick={() =>
                onAddConfiguredToCart(
                  {
                    product,
                    sizeLabel: activeSize.label,
                    unitPriceInr: unitPrice,
                    quantity,
                    recipientName,
                    personalMessage,
                    deliveryDate,
                    selectedCustomOptions: selectedCustom,
                  },
                  true,
                )
              }
              className="px-6 py-3.5 rounded-full bg-[#D6B16D] text-[#49363E] text-sm font-bold hover:bg-[#C79E54] transition-colors whitespace-nowrap"
            >
              Buy Now
            </button>

            <button
              type="button"
              onClick={() => onToggleWishlist(product.id)}
              aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
              className={`p-3.5 rounded-full border transition-colors ${
                isWishlisted
                  ? 'bg-[#6E3A4D] text-white border-[#6E3A4D]'
                  : 'bg-white text-[#49363E] border-[#E9A8BA]'
              }`}
            >
              <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
            </button>
          </div>

          <div className="pt-4 border-t border-[#F8DDE5] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#49363E]/75">
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#D6B16D] shrink-0" />
              <span>Free luxury shipping on orders ₹2,999+</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#D6B16D] shrink-0" />
              <span>Freshness & safe-arrival guarantee</span>
            </div>
          </div>
        </div>
      </div>

      {/* Verified Customer Reviews & Submit Review */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-6 border-t border-[#E9A8BA]/30">
        <div className="lg:col-span-7 space-y-4">
          <h2 className="font-serif text-3xl font-bold text-[#49363E]">
            Customer Reviews ({productReviews.length})
          </h2>
          {productReviews.length === 0 ? (
            <p className="text-sm text-[#49363E]/70">
              Be the first verified guest to share your unboxing experience for this hamper.
            </p>
          ) : (
            <div className="space-y-4">
              {productReviews.map((rev) => (
                <article
                  key={rev.id}
                  className="bg-white rounded-2xl p-5 border border-[#E9A8BA]/25 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      {Array.from({ length: rev.rating }).map((_, idx) => (
                        <Star key={idx} className="w-3.5 h-3.5 fill-[#D6B16D] text-[#D6B16D]" />
                      ))}
                    </div>
                    <span className="text-xs text-[#49363E]/60">
                      {rev.authorName} · {rev.authorLocation}
                    </span>
                  </div>
                  <p className="text-sm text-[#49363E]/85 leading-relaxed">{rev.comment}</p>
                  {rev.photoUrl && (
                    <div className="w-24 h-20 rounded-xl overflow-hidden border border-[#E9A8BA]/30 mt-2">
                      <LuxuryImage src={rev.photoUrl} alt="Customer review photo" className="w-full h-full object-cover" />
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white rounded-3xl border border-[#E9A8BA]/30 p-6 space-y-4">
          <h3 className="font-serif text-2xl font-bold text-[#49363E]">Write a Review</h3>
          {!user ? (
            <div className="space-y-3">
              <p className="text-sm text-[#49363E]/75">
                Sign in to your HAMPER MAKER account to publish a verified rating and unboxing photo.
              </p>
              <button
                type="button"
                onClick={onOpenAccount}
                className="px-5 py-2.5 rounded-full bg-[#6E3A4D] text-white text-xs font-semibold hover:bg-[#582D3D]"
              >
                Sign In to Review
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmitReview} className="space-y-3.5">
              <div>
                <span className="block text-xs font-semibold text-[#49363E] mb-1.5">Your Rating</span>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      aria-label={`Rate ${star} stars`}
                      onClick={() => setReviewRating(star)}
                      className="p-1"
                    >
                      <Star
                        className={`w-5 h-5 ${
                          star <= reviewRating
                            ? 'fill-[#D6B16D] text-[#D6B16D]'
                            : 'text-[#49363E]/25'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="review-location" className="block text-xs font-semibold text-[#49363E] mb-1">
                  Your City
                </label>
                <input
                  id="review-location"
                  type="text"
                  value={reviewLocation}
                  onChange={(e) => setReviewLocation(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/50 text-sm"
                />
              </div>

              <div>
                <label htmlFor="review-comment" className="block text-xs font-semibold text-[#49363E] mb-1">
                  Your Experience
                </label>
                <textarea
                  id="review-comment"
                  required
                  rows={3}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Tell us about the presentation, freshness, and gifting moment..."
                  className="w-full px-3.5 py-2 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/50 text-sm"
                />
              </div>

              <div>
                <label htmlFor="review-photo" className="block text-xs font-semibold text-[#49363E] mb-1">
                  Optional Product Photo
                </label>
                <input
                  id="review-photo"
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="text-xs text-[#49363E]/70"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-full bg-[#6E3A4D] text-white text-sm font-semibold hover:bg-[#582D3D]"
              >
                Submit Verified Review
              </button>
              {reviewMsg && <p className="text-xs font-medium text-[#6E3A4D]">{reviewMsg}</p>}
            </form>
          )}
        </div>
      </section>

      {/* Related Hampers */}
      {related.length > 0 && (
        <section className="space-y-6 pt-6 border-t border-[#E9A8BA]/30">
          <h2 className="font-serif text-3xl font-bold text-[#49363E]">You May Also Adore</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {related.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                isWishlisted={wishlistIds.includes(p.id)}
                onToggleWishlist={onToggleWishlist}
                onQuickView={onQuickView}
                onViewDetails={onViewProduct}
                onAddToCart={(prod) =>
                  onAddConfiguredToCart(
                    {
                      product: prod,
                      sizeLabel: prod.sizes[0]?.label || 'Classic Box',
                      unitPriceInr: prod.discountPriceInr ?? prod.priceInr,
                      quantity: 1,
                      recipientName: '',
                      personalMessage: '',
                      deliveryDate: '',
                      selectedCustomOptions: [],
                    },
                    false,
                  )
                }
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
