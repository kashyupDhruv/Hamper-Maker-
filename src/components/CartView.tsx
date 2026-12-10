import { useState } from 'react';
import { ArrowRight, Gift, Minus, Plus, ShoppingBag, Tag, Trash2 } from 'lucide-react';
import { SEED_COUPONS } from '../data/catalogSeed';
import {
  calculateCartTotals,
  calculateCouponDiscount,
  formatInr,
  LUXURY_GIFT_WRAP_INR,
} from '../lib/pricing';
import type { CartItem, CouponInfo, PageRoute } from '../types/store';
import { LuxuryImage } from './LuxuryImage';

interface CartViewProps {
  items: CartItem[];
  giftWrap: boolean;
  giftMessage: string;
  appliedCoupon: CouponInfo | null;
  featuredCoupons: CouponInfo[];
  onUpdateQty: (key: string, delta: number) => void;
  onRemoveItem: (key: string) => void;
  onGiftWrapChange: (enabled: boolean) => void;
  onGiftMessageChange: (msg: string) => void;
  onApplyCoupon: (coupon: CouponInfo | null) => void;
  onNavigate: (route: PageRoute) => void;
}

export function CartView({
  items,
  giftWrap,
  giftMessage,
  appliedCoupon,
  featuredCoupons,
  onUpdateQty,
  onRemoveItem,
  onGiftWrapChange,
  onGiftMessageChange,
  onApplyCoupon,
  onNavigate,
}: CartViewProps) {
  const [couponInput, setCouponInput] = useState(appliedCoupon?.code || '');
  const [couponFeedback, setCouponFeedback] = useState<{ type: 'idle' | 'ok' | 'err'; msg: string }>({
    type: 'idle',
    msg: '',
  });
  const [validating, setValidating] = useState(false);

  const totals = calculateCartTotals(
    items.map((i) => ({ unitPriceInr: i.unitPriceInr, quantity: i.quantity })),
    { giftWrap, coupon: appliedCoupon },
  );

  const handleValidateCoupon = async (codeOverride?: string) => {
    const code = (codeOverride ?? couponInput).trim().toUpperCase();
    if (!code) return;
    setValidating(true);
    setCouponFeedback({ type: 'idle', msg: '' });
    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, subtotalInr: totals.subtotalInr }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error('API_UNAVAILABLE');
      }
      const data = await res.json();
      if (!res.ok || !data.valid) {
        onApplyCoupon(null);
        setCouponFeedback({ type: 'err', msg: data.error || 'Coupon could not be applied.' });
      } else {
        setCouponInput(data.coupon.code);
        onApplyCoupon(data.coupon);
        setCouponFeedback({
          type: 'ok',
          msg: `Code ${data.coupon.code} applied — you save ${formatInr(data.discountInr)}!`,
        });
      }
    } catch {
      const localCoupon = SEED_COUPONS.find((c) => c.code === code);
      if (!localCoupon) {
        onApplyCoupon(null);
        setCouponFeedback({ type: 'err', msg: 'Invalid coupon code.' });
      } else {
        const check = calculateCouponDiscount(totals.subtotalInr, localCoupon);
        if (!check.valid) {
          onApplyCoupon(null);
          setCouponFeedback({ type: 'err', msg: check.reason || 'Coupon could not be applied.' });
        } else {
          setCouponInput(localCoupon.code);
          onApplyCoupon(localCoupon);
          setCouponFeedback({
            type: 'ok',
            msg: `Code ${localCoupon.code} applied — you save ${formatInr(check.discountInr)}!`,
          });
        }
      }
    } finally {
      setValidating(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-5">
        <div className="w-16 h-16 rounded-full bg-[#F8DDE5] text-[#6E3A4D] flex items-center justify-center mx-auto">
          <ShoppingBag className="w-7 h-7" />
        </div>
        <h1 className="font-serif text-4xl font-bold text-[#49363E]">Your Shopping Bag is Empty</h1>
        <p className="text-sm sm:text-base text-[#49363E]/70 max-w-md mx-auto">
          Explore our curated luxury hampers or design a bespoke box filled with their favourite blooms and treats.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onNavigate('shop')}
            className="px-7 py-3 rounded-full bg-[#6E3A4D] text-white text-sm font-semibold hover:bg-[#582D3D]"
          >
            Browse Hampers
          </button>
          <button
            type="button"
            onClick={() => onNavigate('builder')}
            className="px-7 py-3 rounded-full bg-white text-[#6E3A4D] border border-[#D6B16D] text-sm font-semibold hover:bg-[#F8DDE5]/40"
          >
            Create Custom Hamper
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <h1 className="font-serif text-4xl sm:text-5xl font-bold text-[#49363E] mb-8">
        Your Shopping Bag
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Cart Items + Gift Wrapping */}
        <div className="lg:col-span-8 space-y-4">
          {/* Free Shipping Meter */}
          <div className="bg-white rounded-2xl border border-[#E9A8BA]/30 px-5 py-4">
            <p className="text-xs sm:text-sm font-medium text-[#49363E]">
              {totals.amountToFreeShippingInr === 0
                ? 'Complimentary temperature-safe luxury shipping unlocked!'
                : `Add ${formatInr(totals.amountToFreeShippingInr)} more to unlock complimentary luxury shipping.`}
            </p>
            <div className="mt-2 h-1.5 rounded-full bg-[#F8DDE5] overflow-hidden">
              <div
                className="h-full bg-[#6E3A4D] transition-all duration-300"
                style={{
                  width: `${Math.min(100, Math.round((totals.subtotalInr / totals.freeShippingThresholdInr) * 100))}%`,
                }}
              />
            </div>
          </div>

          {items.map((item) => (
            <article
              key={item.key}
              className="bg-white rounded-2xl border border-[#E9A8BA]/30 p-4 sm:p-5 flex flex-col sm:flex-row gap-4"
            >
              <div className="w-full sm:w-32 aspect-[4/3] sm:aspect-square rounded-xl overflow-hidden bg-[#FFF9F5] shrink-0">
                <LuxuryImage src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
              </div>

              <div className="flex-1 min-w-0 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-serif text-xl font-bold text-[#49363E] leading-snug">
                      {item.title}
                    </h2>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.key)}
                      aria-label={`Remove ${item.title}`}
                      className="p-1.5 text-[#49363E]/50 hover:text-[#A63446] transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-[#49363E]/65 mt-0.5">{item.sizeLabel}</p>
                  {item.recipientName && (
                    <p className="text-xs text-[#6E3A4D] mt-1">For: {item.recipientName}</p>
                  )}
                  {item.personalMessage && (
                    <p className="text-xs text-[#49363E]/70 italic mt-0.5 line-clamp-2">
                      Note: “{item.personalMessage}”
                    </p>
                  )}
                  {item.customizationSummary && item.customizationSummary.length > 0 && (
                    <p className="text-xs text-[#49363E]/65 mt-1.5">
                      Includes: {item.customizationSummary.join(' · ')}
                    </p>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-[#F8DDE5] flex items-center justify-between gap-4">
                  <div className="inline-flex items-center border border-[#E9A8BA]/60 rounded-full bg-[#FFF9F5]">
                    <button
                      type="button"
                      aria-label={`Decrease quantity of ${item.title}`}
                      onClick={() => onUpdateQty(item.key, -1)}
                      className="px-3 py-1.5 text-[#49363E]"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-2.5 text-sm font-bold tabular-nums">{item.quantity}</span>
                    <button
                      type="button"
                      aria-label={`Increase quantity of ${item.title}`}
                      onClick={() => onUpdateQty(item.key, 1)}
                      className="px-3 py-1.5 text-[#49363E]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <span className="text-base font-bold text-[#6E3A4D] tabular-nums">
                    {formatInr(item.unitPriceInr * item.quantity)}
                  </span>
                </div>
              </div>
            </article>
          ))}

          {/* Luxury Gift Wrapping & Message */}
          <div className="bg-white rounded-2xl border border-[#E9A8BA]/30 p-5 space-y-4">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={giftWrap}
                onChange={(e) => onGiftWrapChange(e.target.checked)}
                className="mt-1 accent-[#6E3A4D] w-4 h-4"
              />
              <div className="flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#49363E] inline-flex items-center gap-1.5">
                    <Gift className="w-4 h-4 text-[#D6B16D]" />
                    Signature Couture Gift Wrapping & Wax Seal
                  </span>
                  <span className="text-sm font-bold text-[#6E3A4D] tabular-nums">
                    +{formatInr(LUXURY_GIFT_WRAP_INR)}
                  </span>
                </div>
                <p className="text-xs text-[#49363E]/65 mt-0.5">
                  Double-layered blush silk wrap, dried baby’s breath sprig, and gold foil gift tag.
                </p>
              </div>
            </label>

            <div>
              <label htmlFor="cart-gift-message" className="block text-xs font-semibold text-[#49363E] mb-1.5">
                Order-Wide Personalized Gift Message (Optional)
              </label>
              <textarea
                id="cart-gift-message"
                rows={2}
                value={giftMessage}
                onChange={(e) => onGiftMessageChange(e.target.value)}
                placeholder="Add a heartfelt note for your recipient..."
                className="w-full px-4 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/55 text-sm text-[#49363E] focus:outline-none focus:border-[#6E3A4D]"
              />
            </div>
          </div>
        </div>

        {/* Right Summary & Coupon Box */}
        <aside className="lg:col-span-4 bg-white rounded-3xl border border-[#D6B16D]/40 p-6 space-y-5 shadow-[0_14px_40px_rgba(73,54,62,0.06)]">
          <h2 className="font-serif text-2xl font-bold text-[#49363E]">Order Summary</h2>

          {/* Coupon Form */}
          <div className="space-y-2">
            <label htmlFor="coupon-code-input" className="block text-xs font-semibold text-[#49363E]">
              Apply Coupon Code
            </label>
            <div className="flex gap-2">
              <input
                id="coupon-code-input"
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder="Enter code (e.g. LOVE10)"
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm uppercase tracking-wider font-mono text-[#49363E] focus:outline-none focus:border-[#6E3A4D]"
              />
              <button
                type="button"
                onClick={() => handleValidateCoupon()}
                disabled={validating}
                className="px-4 py-2.5 rounded-xl bg-[#49363E] text-white text-xs font-semibold hover:bg-[#6E3A4D] transition-colors whitespace-nowrap"
              >
                {validating ? 'Applying...' : 'Apply'}
              </button>
            </div>
            {couponFeedback.type !== 'idle' && (
              <p
                className={`text-xs font-medium ${
                  couponFeedback.type === 'ok' ? 'text-[#2C6B4F]' : 'text-[#A63446]'
                }`}
              >
                {couponFeedback.msg}
              </p>
            )}
            {featuredCoupons.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-[11px] text-[#49363E]/60 inline-flex items-center gap-1">
                  <Tag className="w-3 h-3" /> Available:
                </span>
                {featuredCoupons.map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => handleValidateCoupon(c.code)}
                    className="text-[11px] font-mono font-semibold text-[#6E3A4D] hover:underline"
                  >
                    {c.code}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2.5 pt-4 border-t border-[#F8DDE5] text-sm">
            <div className="flex justify-between text-[#49363E]/80">
              <span>Subtotal</span>
              <span className="font-semibold tabular-nums">{formatInr(totals.subtotalInr)}</span>
            </div>
            {totals.discountInr > 0 && (
              <div className="flex justify-between text-[#2C6B4F]">
                <span>Coupon Discount ({appliedCoupon?.code})</span>
                <span className="font-semibold tabular-nums">−{formatInr(totals.discountInr)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#49363E]/80">
              <span>Luxury Shipping</span>
              <span className="font-semibold tabular-nums">
                {totals.shippingInr === 0 ? 'Complimentary' : formatInr(totals.shippingInr)}
              </span>
            </div>
            {totals.giftWrapInr > 0 && (
              <div className="flex justify-between text-[#49363E]/80">
                <span>Couture Gift Wrapping</span>
                <span className="font-semibold tabular-nums">{formatInr(totals.giftWrapInr)}</span>
              </div>
            )}
            <div className="pt-3 border-t border-[#F8DDE5] flex justify-between items-baseline">
              <span className="font-semibold text-[#49363E]">Final Total</span>
              <span data-testid="cart-final-total" className="text-2xl font-bold text-[#6E3A4D] tabular-nums">
                {formatInr(totals.totalInr)}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('checkout')}
            className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-full bg-[#6E3A4D] text-white text-sm font-semibold hover:bg-[#582D3D] transition-colors"
          >
            Proceed to Secure Checkout
            <ArrowRight className="w-4 h-4" />
          </button>
        </aside>
      </div>
    </div>
  );
}
