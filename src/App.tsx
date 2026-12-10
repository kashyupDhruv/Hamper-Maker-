import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { Check, Sparkles, X } from 'lucide-react';
import { getFallbackStoreBootstrap } from './data/catalogSeed';
import { auth, authFetch } from './lib/firebase';
import type {
  CartItem,
  Category,
  CouponInfo,
  OrderRecord,
  PageRoute,
  PolicyKey,
  Product,
  ReviewItem,
  SavedAddress,
  StoreBanner,
  UserProfile,
} from './types/store';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { ShopView } from './components/ShopView';
import { ProductDetailView } from './components/ProductDetailView';
import { CustomHamperBuilder } from './components/CustomHamperBuilder';
import { CartView } from './components/CartView';
import { CheckoutView } from './components/CheckoutView';
import { OrderTrackingView } from './components/OrderTrackingView';
import { AccountView } from './components/AccountView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { ContactView, FaqView, PolicyView } from './components/SupportPages';
import { Footer } from './components/Footer';
import { QuickViewModal } from './components/QuickViewModal';

const CART_STORAGE_KEY = 'hamper_maker_cart_v1';
const WISHLIST_STORAGE_KEY = 'hamper_maker_wishlist_v1';
const RECENT_STORAGE_KEY = 'hamper_maker_recent_v1';

const DEFAULT_BANNER: StoreBanner = {
  id: 0,
  announcementText: 'Make Every Moment Special ❤️',
  headline: 'Every Gift Tells A Beautiful Story',
  subtitle: 'Thoughtfully curated hampers, made with love for your special moments.',
  ctaPrimaryText: 'Shop Now',
  ctaSecondaryText: 'Create Your Own Hamper',
  imageUrl: '/src/assets/images/hero_luxury_hamper_1796883681992.jpg',
  isActive: true,
};

export default function App() {
  const [route, setRoute] = useState<PageRoute>('home');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedPolicy, setSelectedPolicy] = useState<PolicyKey>('shipping');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [banner, setBanner] = useState<StoreBanner>(DEFAULT_BANNER);
  const [featuredCoupons, setFeaturedCoupons] = useState<CouponInfo[]>([]);
  const [paymentConfig, setPaymentConfig] = useState({
    upiEnabled: true,
    upiId: 'nissujaat@ptyes',
    upiPayeeName: 'HAMPER MAKER',
    codEnabled: true,
  });
  const [whatsappNumber, setWhatsappNumber] = useState('919820456789');
  const [loadingStore, setLoadingStore] = useState(true);
  const [storeError, setStoreError] = useState('');

  // Customer Auth & Account State
  const [user, setUser] = useState<UserProfile | null>(null);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);

  // Cart & Abandoned Cart Persistence
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [giftWrap, setGiftWrap] = useState(false);
  const [giftMessage, setGiftMessage] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<CouponInfo | null>(null);

  const [wishlistIds, setWishlistIds] = useState<number[]>(() => {
    try {
      const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as number[]) : [];
    } catch {
      return [];
    }
  });

  const [recentIds, setRecentIds] = useState<number[]>(() => {
    try {
      const raw = localStorage.getItem(RECENT_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as number[]) : [];
    } catch {
      return [];
    }
  });

  // Order Tracking prefill
  const [trackingPrefill, setTrackingPrefill] = useState<{ orderNumber: string; mobile: string }>({
    orderNumber: '',
    mobile: '',
  });

  // Toast feedback
  const [toast, setToast] = useState<string>('');
  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast((cur) => (cur === message ? '' : cur)), 2800);
  }, []);

  // Tasteful delayed offer popup (strictly requires >= 25s dwell + scroll; never fires on arrival)
  const [showOfferModal, setShowOfferModal] = useState(false);

  const loadStoreBootstrap = useCallback(async () => {
    setLoadingStore(true);
    setStoreError('');
    try {
      const res = await fetch('/api/store/bootstrap');
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        throw new Error('Catalog API unavailable');
      }
      const data = await res.json();
      if (!Array.isArray(data.products) || data.products.length === 0) {
        throw new Error('Empty catalog response');
      }
      setCategories(data.categories || []);
      setProducts(data.products || []);
      setReviews(data.reviews || []);
      if (data.banner) setBanner(data.banner);
      setFeaturedCoupons(data.featuredCoupons || []);
      if (data.paymentConfig) setPaymentConfig(data.paymentConfig);
      if (data.whatsappNumber) setWhatsappNumber(data.whatsappNumber);
    } catch {
      const fallback = getFallbackStoreBootstrap();
      setCategories(fallback.categories);
      setProducts(fallback.products);
      setReviews(fallback.reviews);
      setBanner(fallback.banner);
      setFeaturedCoupons(fallback.featuredCoupons);
      setPaymentConfig(fallback.paymentConfig);
      setWhatsappNumber(fallback.whatsappNumber);
    } finally {
      setLoadingStore(false);
    }
  }, []);

  useEffect(() => {
    loadStoreBootstrap();
  }, [loadStoreBootstrap]);

  // Sync Firebase Auth state on load
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) return;
      try {
        const res = await authFetch('/api/auth/me');
        if (res.ok) {
          const data = await res.json();
          setUser(data.user);
        }
      } catch {
        // ignore
      }
    });
    return () => unsub();
  }, []);

  // Fetch user's synced wishlist & addresses when signed in
  useEffect(() => {
    if (!user) {
      setSavedAddresses([]);
      return;
    }
    authFetch('/api/me/dashboard')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        setSavedAddresses(data.addresses || []);
        if (Array.isArray(data.wishlistIds) && data.wishlistIds.length > 0) {
          setWishlistIds((prev) => Array.from(new Set([...prev, ...data.wishlistIds])));
        }
      })
      .catch(() => {});
  }, [user]);

  // Persist cart, wishlist, and recently viewed
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage limits
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlistIds));
    } catch {
      // ignore
    }
  }, [wishlistIds]);

  useEffect(() => {
    try {
      localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(recentIds));
    } catch {
      // ignore
    }
  }, [recentIds]);

  // Delayed promotional modal only after user scrolls + 25s dwell (max once per session)
  useEffect(() => {
    if (sessionStorage.getItem('hm_offer_shown')) return;
    let scrolled = false;
    const onScroll = () => {
      if (window.scrollY > 450) scrolled = true;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    const timer = window.setTimeout(() => {
      if (scrolled && route === 'home') {
        sessionStorage.setItem('hm_offer_shown', '1');
        setShowOfferModal(true);
      }
    }, 25000);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.clearTimeout(timer);
    };
  }, [route]);

  const navigateTo = useCallback(
    (nextRoute: PageRoute, opts?: { category?: string; policy?: PolicyKey }) => {
      if (opts?.category) setSelectedCategory(opts.category);
      if (opts?.policy) setSelectedPolicy(opts.policy);
      setRoute(nextRoute);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [],
  );

  const openProductDetail = (product: Product) => {
    setActiveProduct(product);
    setRecentIds((prev) => [product.id, ...prev.filter((id) => id !== product.id)].slice(0, 6));
    setRoute('product');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleWishlist = async (productId: number) => {
    setWishlistIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId],
    );
    if (user && user.id > 0) {
      await authFetch(`/api/me/wishlist/${productId}`, { method: 'POST' }).catch(() => {});
    }
  };

  const addProductToCart = (
    product: Product,
    sizeLabel?: string,
    quantity = 1,
    extra?: {
      unitPriceInr?: number;
      recipientName?: string;
      personalMessage?: string;
      deliveryDate?: string;
      customizationSummary?: string[];
    },
  ) => {
    const chosenSize = sizeLabel || product.sizes[0]?.label || 'Classic Box';
    const matchedSize = product.sizes.find((s) => s.label === chosenSize);
    const unitPriceInr =
      extra?.unitPriceInr ?? (product.discountPriceInr ?? product.priceInr) + (matchedSize?.priceDelta || 0);
    const key = `prod-${product.id}-${chosenSize}-${extra?.recipientName || ''}-${extra?.personalMessage || ''}`;

    setCart((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) => (i.key === key ? { ...i, quantity: i.quantity + quantity } : i));
      }
      return [
        ...prev,
        {
          key,
          type: 'product',
          productId: product.id,
          slug: product.slug,
          title: product.name,
          imageUrl: product.images[0] || '',
          unitPriceInr,
          quantity,
          sizeLabel: chosenSize,
          recipientName: extra?.recipientName,
          personalMessage: extra?.personalMessage,
          deliveryDate: extra?.deliveryDate,
          customizationSummary: extra?.customizationSummary,
        },
      ];
    });
    showToast(`Added "${product.name}" to your shopping bag`);
  };

  const addCustomItemToCart = (item: CartItem) => {
    setCart((prev) => [...prev, item]);
    showToast(`Added "${item.title}" to your shopping bag`);
  };

  const updateCartQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => (item.key === key ? { ...item, quantity: item.quantity + delta } : item))
        .filter((item) => item.quantity > 0),
    );
  };

  const removeCartItem = (key: string) => {
    setCart((prev) => prev.filter((item) => item.key !== key));
  };

  const handleOrderSuccess = (_order: OrderRecord) => {
    setCart([]);
    setAppliedCoupon(null);
    setGiftWrap(false);
    setGiftMessage('');
    loadStoreBootstrap();
  };

  const handleTrackOrder = (orderNumber: string, mobile: string) => {
    setTrackingPrefill({ orderNumber, mobile });
    navigateTo('tracking');
  };

  const totalCartItems = cart.reduce((sum, i) => sum + i.quantity, 0);
  const recentlyViewedProducts = recentIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p));

  return (
    <div className="min-h-screen flex flex-col bg-[#FFF9F5] text-[#49363E] overflow-x-clip">
      <Header
        announcementText={banner.announcementText}
        currentRoute={route}
        cartCount={totalCartItems}
        wishlistCount={wishlistIds.length}
        user={user}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSearchSubmit={(q) => {
          setSearchQuery(q);
          navigateTo('shop', { category: 'all' });
        }}
        onNavigate={navigateTo}
      />

      <main className="flex-1">
        {storeError && (
          <div className="max-w-3xl mx-auto mt-8 px-4">
            <div className="bg-white rounded-2xl border border-[#A63446]/30 p-6 text-center space-y-3">
              <p className="text-sm text-[#A63446] font-medium">{storeError}</p>
              <button
                type="button"
                onClick={loadStoreBootstrap}
                className="px-5 py-2 rounded-full bg-[#6E3A4D] text-white text-xs font-semibold"
              >
                Retry Loading Store
              </button>
            </div>
          </div>
        )}

        {loadingStore && products.length === 0 ? (
          <div className="max-w-7xl mx-auto px-4 py-24 text-center space-y-4">
            <div className="w-10 h-10 rounded-full border-2 border-[#E9A8BA] border-t-[#6E3A4D] animate-spin mx-auto" />
            <p className="font-serif text-2xl text-[#6E3A4D]">Preparing the HAMPER MAKER Boutique...</p>
          </div>
        ) : (
          <>
            {route === 'home' && (
              <HomeView
                banner={banner}
                categories={categories}
                products={products}
                reviews={reviews}
                recentlyViewed={recentlyViewedProducts}
                wishlistIds={wishlistIds}
                onNavigate={navigateTo}
                onToggleWishlist={toggleWishlist}
                onQuickView={setQuickViewProduct}
                onViewProduct={openProductDetail}
                onAddToCart={(p) => addProductToCart(p)}
              />
            )}

            {route === 'shop' && (
              <ShopView
                categories={categories}
                products={products}
                selectedCategory={selectedCategory}
                searchQuery={searchQuery}
                wishlistIds={wishlistIds}
                onCategoryChange={setSelectedCategory}
                onSearchChange={setSearchQuery}
                onToggleWishlist={toggleWishlist}
                onQuickView={setQuickViewProduct}
                onViewProduct={openProductDetail}
                onAddToCart={(p) => addProductToCart(p)}
              />
            )}

            {route === 'product' && activeProduct && (
              <ProductDetailView
                product={activeProduct}
                allProducts={products}
                wishlistIds={wishlistIds}
                user={user}
                onBackToShop={() => navigateTo('shop')}
                onToggleWishlist={toggleWishlist}
                onViewProduct={openProductDetail}
                onQuickView={setQuickViewProduct}
                onAddConfiguredToCart={(cfg, goToCheckout) => {
                  addProductToCart(cfg.product, cfg.sizeLabel, cfg.quantity, {
                    unitPriceInr: cfg.unitPriceInr,
                    recipientName: cfg.recipientName,
                    personalMessage: cfg.personalMessage,
                    deliveryDate: cfg.deliveryDate,
                    customizationSummary: cfg.selectedCustomOptions,
                  });
                  if (goToCheckout) navigateTo('checkout');
                }}
                onOpenAccount={() => navigateTo('account')}
              />
            )}

            {route === 'builder' && (
              <CustomHamperBuilder
                onAddCustomHamperToCart={(item) => {
                  addCustomItemToCart(item);
                }}
                onHamperSaved={() => showToast('Your bespoke hamper has been saved!')}
              />
            )}

            {route === 'cart' && (
              <CartView
                items={cart}
                giftWrap={giftWrap}
                giftMessage={giftMessage}
                appliedCoupon={appliedCoupon}
                featuredCoupons={featuredCoupons}
                onUpdateQty={updateCartQty}
                onRemoveItem={removeCartItem}
                onGiftWrapChange={setGiftWrap}
                onGiftMessageChange={setGiftMessage}
                onApplyCoupon={setAppliedCoupon}
                onNavigate={navigateTo}
              />
            )}

            {route === 'checkout' && (
              <CheckoutView
                items={cart}
                giftWrap={giftWrap}
                giftMessage={giftMessage}
                appliedCoupon={appliedCoupon}
                user={user}
                savedAddresses={savedAddresses}
                paymentConfig={paymentConfig}
                whatsappNumber={whatsappNumber}
                onOrderSuccess={handleOrderSuccess}
                onNavigate={navigateTo}
                onTrackOrder={handleTrackOrder}
              />
            )}

            {route === 'tracking' && (
              <OrderTrackingView
                initialOrderNumber={trackingPrefill.orderNumber}
                initialMobile={trackingPrefill.mobile}
              />
            )}

            {route === 'account' && (
              <AccountView
                user={user}
                products={products}
                wishlistIds={wishlistIds}
                onAuthUpdated={setUser}
                onToggleWishlist={toggleWishlist}
                onAddProductToCart={(p) => addProductToCart(p)}
                onAddSavedCustomToCart={(item) => {
                  addCustomItemToCart(item);
                  navigateTo('cart');
                }}
                onTrackOrder={handleTrackOrder}
                onNavigate={navigateTo}
              />
            )}

            {route === 'admin' && (
              <AdminDashboardView
                user={user}
                onAuthUpdated={setUser}
                onStoreDataChanged={loadStoreBootstrap}
              />
            )}

            {route === 'contact' && <ContactView whatsappNumber={whatsappNumber} />}
            {route === 'faq' && <FaqView />}
            {route === 'policy' && <PolicyView policy={selectedPolicy} />}
          </>
        )}
      </main>

      <Footer categories={categories} whatsappNumber={whatsappNumber} onNavigate={navigateTo} />

      <QuickViewModal
        product={quickViewProduct}
        isWishlisted={quickViewProduct ? wishlistIds.includes(quickViewProduct.id) : false}
        onClose={() => setQuickViewProduct(null)}
        onToggleWishlist={toggleWishlist}
        onAddToCart={(prod, size, qty) => addProductToCart(prod, size, qty)}
        onViewFullDetails={openProductDetail}
      />

      {/* Tasteful Delayed Welcome Offer Modal */}
      {showOfferModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Welcome gift code"
          className="fixed inset-0 z-50 bg-[#49363E]/45 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-[#FFF9F5] rounded-3xl max-w-md w-full p-8 border border-[#D6B16D]/50 shadow-2xl text-center relative space-y-4">
            <button
              type="button"
              onClick={() => setShowOfferModal(false)}
              aria-label="Close welcome offer"
              className="absolute top-4 right-4 p-1.5 text-[#49363E]/60 hover:text-[#49363E]"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="w-12 h-12 rounded-full bg-[#F8DDE5] text-[#6E3A4D] flex items-center justify-center mx-auto">
              <Sparkles className="w-5 h-5 text-[#D6B16D]" />
            </div>
            <h2 className="font-serif text-3xl font-bold text-[#49363E]">
              A Little Gift For You
            </h2>
            <p className="text-sm text-[#49363E]/75">
              Enjoy 10% off your bespoke gift hamper on orders above ₹1,500 using code:
            </p>
            <p className="font-mono text-xl font-bold tracking-[0.2em] text-[#6E3A4D] bg-white py-3 rounded-2xl border border-[#E9A8BA]/50">
              LOVE10
            </p>
            <button
              type="button"
              onClick={() => {
                setShowOfferModal(false);
                navigateTo('shop', { category: 'all' });
              }}
              className="w-full py-3 rounded-full bg-[#6E3A4D] text-white text-sm font-semibold hover:bg-[#582D3D]"
            >
              Start Curating
            </button>
          </div>
        </div>
      )}

      {/* Subtle Add-to-Cart Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-[#49363E] text-[#FFF9F5] px-5 py-3 rounded-full shadow-xl flex items-center gap-2 text-xs sm:text-sm font-medium"
        >
          <Check className="w-4 h-4 text-[#D6B16D]" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
