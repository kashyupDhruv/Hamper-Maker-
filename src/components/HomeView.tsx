import { useState } from 'react';
import {
  ArrowRight,
  Gift,
  Heart,
  Instagram,
  Mail,
  ShieldCheck,
  Sparkles,
  Star,
  Truck,
} from 'lucide-react';
import type { Category, PageRoute, Product, ReviewItem, StoreBanner } from '../types/store';
import { LuxuryImage } from './LuxuryImage';
import { ProductCard } from './ProductCard';

interface HomeViewProps {
  banner: StoreBanner;
  categories: Category[];
  products: Product[];
  reviews: ReviewItem[];
  recentlyViewed: Product[];
  wishlistIds: number[];
  onNavigate: (route: PageRoute, opts?: { category?: string }) => void;
  onToggleWishlist: (id: number) => void;
  onQuickView: (product: Product) => void;
  onViewProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
}

export function HomeView({
  banner,
  categories,
  products,
  reviews,
  recentlyViewed,
  wishlistIds,
  onNavigate,
  onToggleWishlist,
  onQuickView,
  onViewProduct,
  onAddToCart,
}: HomeViewProps) {
  const [collectionTab, setCollectionTab] = useState<'bestsellers' | 'trending' | 'new'>('bestsellers');
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterStatus, setNewsletterStatus] = useState<{ type: 'idle' | 'ok' | 'err'; msg: string }>({
    type: 'idle',
    msg: '',
  });
  const [submittingNews, setSubmittingNews] = useState(false);

  const collectionProducts = products
    .filter((p) => {
      if (collectionTab === 'bestsellers') return p.isBestSeller;
      if (collectionTab === 'trending') return p.isTrending;
      return p.isNewArrival;
    })
    .slice(0, 6);

  const displayedProducts = collectionProducts.length ? collectionProducts : products.slice(0, 6);

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingNews(true);
    setNewsletterStatus({ type: 'idle', msg: '' });
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: newsletterEmail }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNewsletterStatus({ type: 'err', msg: data.error || 'Could not subscribe.' });
      } else {
        setNewsletterStatus({ type: 'ok', msg: data.message });
        setNewsletterEmail('');
      }
    } catch {
      setNewsletterStatus({ type: 'err', msg: 'Connection error. Please try again.' });
    } finally {
      setSubmittingNews(false);
    }
  };

  const galleryShots = [
    { src: banner.imageUrl, caption: 'Parisian Rose Story Box' },
    { src: categories[0]?.imageUrl || banner.imageUrl, caption: 'Blush Birthday Keepsake' },
    { src: categories[1]?.imageUrl || banner.imageUrl, caption: 'Velvet Anniversary Chest' },
    { src: categories[3]?.imageUrl || banner.imageUrl, caption: 'Belgian Ruby Pralines' },
    { src: categories[4]?.imageUrl || banner.imageUrl, caption: 'Ivory Leatherette Trunk' },
    { src: categories[7]?.imageUrl || banner.imageUrl, caption: 'Soul Sister Hatbox' },
  ];

  return (
    <div className="space-y-20 pb-20">
      {/* 1. Editorial Luxury Hero */}
      <section className="relative bg-gradient-to-br from-[#FFF9F5] via-[#FDF0F4] to-[#F8DDE5]/65 border-b border-[#E9A8BA]/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center">
            <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#6E3A4D] mb-4">
              Bespoke Luxury Gifting House · India
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-[54px] font-bold text-[#49363E] leading-[1.08] text-balance">
              {banner.headline}
            </h1>
            <p className="mt-5 text-base sm:text-lg text-[#49363E]/80 leading-relaxed max-w-xl">
              {banner.subtitle}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => onNavigate('shop', { category: 'all' })}
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#6E3A4D] text-white text-sm font-semibold hover:bg-[#582D3D] shadow-[0_10px_28px_rgba(110,58,77,0.22)] transition-all whitespace-nowrap"
              >
                {banner.ctaPrimaryText}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('builder')}
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-white text-[#6E3A4D] border border-[#D6B16D] text-sm font-semibold hover:bg-[#F8DDE5]/40 transition-all whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4 text-[#D6B16D]" />
                {banner.ctaSecondaryText}
              </button>
            </div>

            <div className="mt-9 pt-6 border-t border-[#E9A8BA]/40 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#49363E]/75">
              <span>Hand-Wrapped in Satin</span>
              <span aria-hidden="true">·</span>
              <span>Free Shipping Above ₹2,999</span>
              <span aria-hidden="true">·</span>
              <span>Calligraphy Note Included</span>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="relative h-full min-h-[300px] sm:min-h-[420px] rounded-3xl overflow-hidden shadow-[0_24px_60px_rgba(73,54,62,0.12)] border border-white/80">
              <LuxuryImage
                src={banner.imageUrl}
                alt="HAMPER MAKER signature blush and gold luxury gift hamper"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Shop by Occasion & Category (All 8 Requested Categories) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#6E3A4D] mb-2">
              Curated Collections
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#49363E] text-balance">
              Thoughtful Hampers for Every Celebration
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('shop', { category: 'all' })}
            className="text-sm font-semibold text-[#6E3A4D] hover:underline inline-flex items-center gap-1.5 self-start sm:self-auto"
          >
            View All Hampers <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onNavigate('shop', { category: cat.slug })}
              className="group text-left bg-white rounded-2xl overflow-hidden border border-[#E9A8BA]/25 hover:border-[#D6B16D] shadow-[0_6px_22px_rgba(73,54,62,0.04)] hover:-translate-y-0.5 transition-all duration-200"
            >
              <div className="aspect-[4/3] overflow-hidden bg-[#FFF9F5]">
                <LuxuryImage
                  src={cat.imageUrl}
                  alt={cat.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div className="p-4">
                <h3 className="font-serif text-lg sm:text-xl font-semibold text-[#49363E] group-hover:text-[#6E3A4D] transition-colors">
                  {cat.name}
                </h3>
                <p className="text-xs text-[#49363E]/65 mt-1 line-clamp-2 leading-relaxed">
                  {cat.description}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 3. Best Sellers / Trending / New Arrivals Tabbed Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#6E3A4D] mb-2">
              Signature Editions
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#49363E]">
              Most Loved Gift Hampers
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Featured hamper collections"
            className="inline-flex items-center p-1 bg-[#F8DDE5]/55 rounded-full self-start"
          >
            {(
              [
                { id: 'bestsellers', label: 'Best Sellers' },
                { id: 'trending', label: 'Trending Hampers' },
                { id: 'new', label: 'New Arrivals' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={collectionTab === tab.id}
                onClick={() => setCollectionTab(tab.id)}
                className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                  collectionTab === tab.id
                    ? 'bg-[#6E3A4D] text-white shadow-sm'
                    : 'text-[#49363E] hover:text-[#6E3A4D]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {displayedProducts.map((product) => (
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
      </section>

      {/* 4. Bespoke Custom Hamper Atelier Spotlight */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-gradient-to-r from-[#F8DDE5]/80 via-[#FFF9F5] to-[#F3E6D8]/70 border border-[#D6B16D]/35 p-8 sm:p-12 lg:p-14 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#6E3A4D]">
              The Bespoke Studio
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#49363E] text-balance">
              Build a One-of-a-Kind Hamper Handcrafted to Their Heart
            </h2>
            <p className="text-sm sm:text-base text-[#49363E]/80 leading-relaxed max-w-2xl">
              Choose your keepsake box silhouette, blush or velvet finish, fresh roses, Belgian chocolates,
              niche perfume, dainty jewellery, and wax-sealed letter—with live pricing and preview.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('builder')}
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#6E3A4D] text-white text-sm font-semibold hover:bg-[#582D3D] transition-colors"
              >
                Start Building Your Hamper
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('tracking')}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-white text-[#49363E] border border-[#E9A8BA] text-sm font-semibold hover:bg-[#F8DDE5]/40 transition-colors"
              >
                Track Existing Order
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 gap-3 text-xs sm:text-sm">
            {[
              { step: '01', title: 'Select Keepsake Box', desc: 'Magnetic, Velvet Chest, Hatbox or Trunk' },
              { step: '02', title: 'Curate Delights', desc: 'Blooms, Belgian Pralines, EDP & Jewellery' },
              { step: '03', title: 'Add Personal Touches', desc: 'Calligraphy message & photo reference' },
              { step: '04', title: 'Delivered with Love', desc: 'Temperature-safe luxury pan-India delivery' },
            ].map((item) => (
              <div
                key={item.step}
                className="bg-white/90 rounded-2xl p-4 border border-[#E9A8BA]/25"
              >
                <span className="font-mono text-xs text-[#D6B16D] font-semibold">{item.step}</span>
                <h3 className="font-serif text-lg font-semibold text-[#49363E] mt-1">{item.title}</h3>
                <p className="text-xs text-[#49363E]/65 mt-1">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Why Choose Us */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#6E3A4D] mb-2">
            The HAMPER MAKER Promise
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#49363E]">
            Crafted Like Couture, Delivered With Care
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              icon: Gift,
              title: 'Artisanal Presentation',
              body: 'Every hamper is hand-packed in rigid keepsake boxes lined with tissue and finished with champagne satin ribbon.',
            },
            {
              icon: Heart,
              title: 'Personal Calligraphy Notes',
              body: 'Every gift includes your heartfelt message written on textured cream stationery or sealed in burgundy wax.',
            },
            {
              icon: Truck,
              title: 'Scheduled Date Delivery',
              body: 'Choose your exact celebration date with express 1–2 day metro courier and insulated chocolate protection.',
            },
            {
              icon: ShieldCheck,
              title: 'Verified Secure Checkout',
              body: 'Protected UPI, Google Pay, Card & Cash on Delivery checkout with real-time 7-stage order tracking.',
            },
          ].map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="bg-white rounded-2xl p-6 border border-[#E9A8BA]/25 shadow-[0_6px_24px_rgba(73,54,62,0.03)]"
              >
                <div className="w-11 h-11 rounded-2xl bg-[#F8DDE5]/70 text-[#6E3A4D] flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-serif text-xl font-semibold text-[#49363E]">{pillar.title}</h3>
                <p className="text-sm text-[#49363E]/70 mt-2 leading-relaxed">{pillar.body}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 6. Customer Reviews & Testimonials */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#6E3A4D] mb-2">
              Love Letters From Our Guests
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#49363E]">
              Verified Stories & Reviews
            </h2>
          </div>
          <p className="text-sm text-[#49363E]/70 tabular-nums">
            Rated 4.95 / 5 across 2,400+ gifted hampers
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {reviews.slice(0, 4).map((rev) => (
            <article
              key={rev.id}
              className="bg-white rounded-2xl p-6 border border-[#E9A8BA]/25 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-1 mb-3">
                  {Array.from({ length: rev.rating }).map((_, idx) => (
                    <Star key={idx} className="w-3.5 h-3.5 fill-[#D6B16D] text-[#D6B16D]" />
                  ))}
                </div>
                <p className="text-sm text-[#49363E]/85 leading-relaxed">“{rev.comment}”</p>
              </div>
              <div className="mt-5 pt-4 border-t border-[#F8DDE5] flex items-center gap-3">
                {rev.photoUrl && (
                  <div className="w-10 h-10 rounded-full overflow-hidden shrink-0 border border-[#E9A8BA]/40">
                    <LuxuryImage src={rev.photoUrl} alt={rev.authorName} className="w-full h-full object-cover" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#49363E] truncate">{rev.authorName}</p>
                  <p className="text-xs text-[#49363E]/60 truncate">
                    {rev.authorLocation} · Verified Buyer
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 7. Instagram Editorial Gallery */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#6E3A4D] mb-2">
              @hampermaker.in
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#49363E]">
              Moments Unboxed on Instagram
            </h2>
          </div>
          <a
            href="https://instagram.com"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#6E3A4D] hover:underline"
          >
            <Instagram className="w-4 h-4" />
            Follow Our Boutique
          </a>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
          {galleryShots.map((shot, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onNavigate('shop', { category: 'all' })}
              className="group relative aspect-square rounded-2xl overflow-hidden bg-[#F8DDE5]/30"
            >
              <LuxuryImage
                src={shot.src}
                alt={shot.caption}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#49363E]/70 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-3">
                <span className="text-xs text-white font-medium text-left">{shot.caption}</span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Recently Viewed Products (only if browsed) */}
      {recentlyViewed.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#49363E] mb-6">
            Recently Viewed Hampers
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {recentlyViewed.slice(0, 4).map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                isWishlisted={wishlistIds.includes(p.id)}
                onToggleWishlist={onToggleWishlist}
                onQuickView={onQuickView}
                onViewDetails={onViewProduct}
                onAddToCart={onAddToCart}
              />
            ))}
          </div>
        </section>
      )}

      {/* 8. Newsletter Subscription */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-white border border-[#E9A8BA]/40 p-8 sm:p-12 text-center shadow-[0_14px_40px_rgba(73,54,62,0.05)]">
          <div className="w-12 h-12 rounded-full bg-[#F8DDE5] text-[#6E3A4D] flex items-center justify-center mx-auto mb-4">
            <Mail className="w-5 h-5" />
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#49363E]">
            Join the HAMPER MAKER Atelier List
          </h2>
          <p className="text-sm sm:text-base text-[#49363E]/75 mt-3 max-w-lg mx-auto">
            Receive seasonal hamper previews, early festive booking access, and 10% off your first curated box.
          </p>

          <form
            onSubmit={handleNewsletter}
            className="mt-7 max-w-md mx-auto flex flex-col sm:flex-row gap-3"
          >
            <label htmlFor="home-newsletter-email" className="sr-only">
              Email address
            </label>
            <input
              id="home-newsletter-email"
              type="email"
              required
              value={newsletterEmail}
              onChange={(e) => setNewsletterEmail(e.target.value)}
              placeholder="Enter your email address"
              className="flex-1 px-5 py-3 rounded-full border border-[#E9A8BA] bg-[#FFF9F5] text-sm text-[#49363E] placeholder:text-[#49363E]/45 focus:outline-none focus:border-[#6E3A4D]"
            />
            <button
              type="submit"
              disabled={submittingNews}
              className="px-7 py-3 rounded-full bg-[#6E3A4D] text-white text-sm font-semibold hover:bg-[#582D3D] transition-colors whitespace-nowrap disabled:opacity-60"
            >
              {submittingNews ? 'Subscribing...' : 'Subscribe'}
            </button>
          </form>

          {newsletterStatus.type !== 'idle' && (
            <p
              className={`mt-4 text-xs sm:text-sm font-medium ${
                newsletterStatus.type === 'ok' ? 'text-[#2C6B4F]' : 'text-[#A63446]'
              }`}
            >
              {newsletterStatus.msg}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
