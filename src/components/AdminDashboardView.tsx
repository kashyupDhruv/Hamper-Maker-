import { useEffect, useState } from 'react';
import {
  BarChart3,
  Edit3,
  Gift,
  Image as ImageIcon,
  Lock,
  Package,
  Plus,
  RefreshCw,
  ShieldCheck,
  Star,
  Tag,
  Trash2,
  Users,
} from 'lucide-react';
import {
  authFetch,
  setInMemorySessionToken,
  signInWithGoogle,
} from '../lib/firebase';
import { formatInr, ORDER_TRACKING_STEPS } from '../lib/pricing';
import type {
  Category,
  CouponInfo,
  OrderRecord,
  Product,
  ReviewItem,
  SavedCustomHamper,
  StoreBanner,
  UserProfile,
} from '../types/store';

interface AdminDashboardViewProps {
  user: UserProfile | null;
  onAuthUpdated: (user: UserProfile | null) => void;
  onStoreDataChanged: () => void;
}

interface AdminOverviewData {
  metrics: {
    totalSalesInr: number;
    totalOrders: number;
    pendingOrders: number;
    completedOrders: number;
    totalCustomers: number;
    averageOrderValueInr: number;
  };
  revenueByMethod: Record<string, number>;
  codEnabled: boolean;
  upiId?: string;
  orders: OrderRecord[];
  products: Product[];
  categories: Category[];
  customers: { id: number; email: string; fullName: string; phone: string | null; role: string; createdAt: string }[];
  coupons: CouponInfo[];
  reviews: ReviewItem[];
  customHampers: SavedCustomHamper[];
  banner: StoreBanner | null;
}

const IMAGE_PRESETS = [
  { label: 'Hero Parisian Box', url: '/src/assets/images/hero_luxury_hamper_1796883681992.jpg' },
  { label: 'Birthday Blush Box', url: '/src/assets/images/hamper_birthday_blush_1796883681359.jpg' },
  { label: 'Anniversary Velvet Chest', url: '/src/assets/images/hamper_anniversary_rose_1796883681132.jpg' },
  { label: 'Artisan Chocolate Box', url: '/src/assets/images/hamper_chocolate_gold_1796883683088.jpg' },
  { label: 'Ivory Leatherette Trunk', url: '/src/assets/images/hamper_luxury_soiree_1796883681916.jpg' },
  { label: 'Parisian Rose Hatbox', url: '/src/assets/images/hamper_personalized_bff_1796883685902.jpg' },
];

export function AdminDashboardView({
  user,
  onAuthUpdated,
  onStoreDataChanged,
}: AdminDashboardViewProps) {
  const [adminStatus, setAdminStatus] = useState<{ envConfigured: boolean; claimed: boolean } | null>(null);
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const [tab, setTab] = useState<
    'overview' | 'products' | 'orders' | 'coupons' | 'customers' | 'reviews' | 'hampers' | 'banner'
  >('overview');
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState('');

  // Product editor state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [prodForm, setProdForm] = useState({
    name: '',
    categoryId: '',
    shortDescription: '',
    description: '',
    priceInr: '3499',
    discountPriceInr: '2999',
    stock: '25',
    occasion: 'Birthday',
    imageUrl: IMAGE_PRESETS[0].url,
    isBestSeller: false,
    isTrending: false,
    isNewArrival: true,
  });

  // New Category
  const [newCategoryName, setNewCategoryName] = useState('');

  // New Coupon
  const [couponForm, setCouponForm] = useState({
    code: '',
    description: '',
    discountType: 'percent' as 'percent' | 'flat',
    discountValue: '15',
    minOrderInr: '1500',
    maxDiscountInr: '500',
  });

  // Banner editor
  const [bannerForm, setBannerForm] = useState({
    announcementText: 'Make Every Moment Special ❤️',
    headline: 'Every Gift Tells A Beautiful Story',
    subtitle: 'Thoughtfully curated hampers, made with love for your special moments.',
    ctaPrimaryText: 'Shop Now',
    ctaSecondaryText: 'Create Your Own Hamper',
    imageUrl: IMAGE_PRESETS[0].url,
  });

  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    if (!isAdmin) {
      fetch('/api/auth/admin-status')
        .then((r) => r.json())
        .then(setAdminStatus)
        .catch(() => {});
    }
  }, [isAdmin]);

  const loadAdminOverview = async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/admin/overview');
      if (!res.ok) return;
      const json = (await res.json()) as AdminOverviewData;
      setData(json);
      if (json.banner) {
        setBannerForm({
          announcementText: json.banner.announcementText,
          headline: json.banner.headline,
          subtitle: json.banner.subtitle,
          ctaPrimaryText: json.banner.ctaPrimaryText,
          ctaSecondaryText: json.banner.ctaSecondaryText,
          imageUrl: json.banner.imageUrl,
        });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      loadAdminOverview();
    }
  }, [isAdmin]);

  const handleGoogleAdmin = async () => {
    setAuthError('');
    setAuthBusy(true);
    try {
      setInMemorySessionToken(null);
      await signInWithGoogle();
      const res = await authFetch('/api/auth/me');
      const json = await res.json();
      if (!res.ok || json.user?.role !== 'admin') {
        setAuthError('This Google account does not have Administrator privileges.');
      } else {
        onAuthUpdated(json.user);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handlePasscodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const endpoint = adminStatus?.claimed ? '/api/auth/admin-login' : '/api/auth/admin-claim';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const json = await res.json();
      if (!res.ok) {
        setAuthError(json.error || 'Admin access denied.');
      } else {
        setInMemorySessionToken(json.token);
        onAuthUpdated(json.user);
      }
    } catch {
      setAuthError('Unable to reach server.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleProductFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || file.size > 1_800_000) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setProdForm((f) => ({ ...f, imageUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback('');
    const payload = {
      name: prodForm.name,
      categoryId: prodForm.categoryId ? Number(prodForm.categoryId) : data?.categories[0]?.id ?? null,
      shortDescription: prodForm.shortDescription,
      description: prodForm.description,
      priceInr: Number(prodForm.priceInr),
      discountPriceInr: prodForm.discountPriceInr ? Number(prodForm.discountPriceInr) : null,
      stock: Number(prodForm.stock),
      occasion: prodForm.occasion,
      images: [prodForm.imageUrl],
      isBestSeller: prodForm.isBestSeller,
      isTrending: prodForm.isTrending,
      isNewArrival: prodForm.isNewArrival,
    };

    const url = editingId ? `/api/admin/products/${editingId}` : '/api/admin/products';
    const method = editingId ? 'PATCH' : 'POST';
    const res = await authFetch(url, { method, body: JSON.stringify(payload) });
    const json = await res.json();
    if (!res.ok) {
      setFeedback(json.error || 'Could not save product.');
      return;
    }
    setFeedback(editingId ? 'Product updated in catalog!' : 'New luxury hamper published!');
    setEditingId(null);
    setProdForm({
      name: '',
      categoryId: '',
      shortDescription: '',
      description: '',
      priceInr: '3499',
      discountPriceInr: '2999',
      stock: '25',
      occasion: 'Birthday',
      imageUrl: IMAGE_PRESETS[0].url,
      isBestSeller: false,
      isTrending: false,
      isNewArrival: true,
    });
    await loadAdminOverview();
    onStoreDataChanged();
  };

  const handleDeleteProduct = async (id: number) => {
    await authFetch(`/api/admin/products/${id}`, { method: 'DELETE' });
    await loadAdminOverview();
    onStoreDataChanged();
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    await authFetch('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify({ name: newCategoryName, imageUrl: IMAGE_PRESETS[0].url }),
    });
    setNewCategoryName('');
    await loadAdminOverview();
    onStoreDataChanged();
  };

  const handleUpdateOrder = async (
    orderId: number,
    updates: { status?: string; paymentStatus?: string; trackingNumber?: string; courierName?: string },
  ) => {
    const res = await authFetch(`/api/admin/orders/${orderId}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    if (res.ok) {
      setFeedback('Order updated in database.');
      await loadAdminOverview();
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/admin/coupons', {
      method: 'POST',
      body: JSON.stringify({
        code: couponForm.code,
        description: couponForm.description,
        discountType: couponForm.discountType,
        discountValue: Number(couponForm.discountValue),
        minOrderInr: Number(couponForm.minOrderInr),
        maxDiscountInr: Number(couponForm.maxDiscountInr),
      }),
    });
    if (res.ok) {
      setCouponForm({
        code: '',
        description: '',
        discountType: 'percent',
        discountValue: '15',
        minOrderInr: '1500',
        maxDiscountInr: '500',
      });
      await loadAdminOverview();
      onStoreDataChanged();
    }
  };

  const handleToggleCod = async () => {
    if (!data) return;
    await authFetch('/api/admin/settings/cod', {
      method: 'PUT',
      body: JSON.stringify({ enabled: !data.codEnabled }),
    });
    await loadAdminOverview();
    onStoreDataChanged();
  };

  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/admin/banner', {
      method: 'PUT',
      body: JSON.stringify(bannerForm),
    });
    if (res.ok) {
      setFeedback('Homepage banner updated live!');
      await loadAdminOverview();
      onStoreDataChanged();
    }
  };

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto px-4 py-14 sm:py-20">
        <div className="bg-white rounded-3xl border border-[#D6B16D]/50 p-8 shadow-[0_18px_50px_rgba(73,54,62,0.08)] space-y-6">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-full bg-[#F8DDE5] text-[#6E3A4D] flex items-center justify-center mx-auto">
              <ShieldCheck className="w-7 h-7" />
            </div>
            <h1 className="font-serif text-3xl font-bold text-[#49363E]">
              HAMPER MAKER Admin Portal
            </h1>
            <p className="text-xs sm:text-sm text-[#49363E]/70">
              Restricted to authorized store administrators. Sign in with your owner Google account or verified admin passcode.
            </p>
          </div>

          <button
            type="button"
            onClick={handleGoogleAdmin}
            disabled={authBusy}
            className="w-full py-3 rounded-full bg-[#6E3A4D] text-white text-sm font-semibold hover:bg-[#582D3D]"
          >
            Sign In with Owner Google Account
          </button>

          <div className="flex items-center gap-3 text-xs text-[#49363E]/45">
            <span className="h-px flex-1 bg-[#E9A8BA]/35" />
            <span>or server-verified passcode</span>
            <span className="h-px flex-1 bg-[#E9A8BA]/35" />
          </div>

          <form onSubmit={handlePasscodeSubmit} className="space-y-3.5">
            <div>
              <label htmlFor="admin-passcode" className="block text-xs font-semibold text-[#49363E] mb-1.5">
                {adminStatus && !adminStatus.claimed
                  ? 'First-Run Setup: Create Store Admin Passcode (min 8 chars)'
                  : 'Enter Admin Passcode'}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#6E3A4D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="admin-passcode"
                  type="password"
                  required
                  minLength={8}
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm"
                />
              </div>
            </div>
            {authError && <p className="text-xs text-[#A63446] font-medium">{authError}</p>}
            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-3 rounded-full border border-[#6E3A4D] text-[#6E3A4D] hover:bg-[#F8DDE5]/40 text-sm font-semibold"
            >
              {adminStatus && !adminStatus.claimed ? 'Claim & Open Admin Dashboard' : 'Unlock Admin Panel'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#E9A8BA]/35">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#6E3A4D]">
            Store Operations & Analytics
          </p>
          <h1 className="font-serif text-4xl font-bold text-[#49363E]">Admin Dashboard</h1>
        </div>
        <div className="flex items-center gap-3">
          {feedback && <span className="text-xs font-semibold text-[#2C6B4F]">{feedback}</span>}
          <button
            type="button"
            onClick={loadAdminOverview}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#E9A8BA] text-xs font-semibold text-[#49363E] hover:bg-[#F8DDE5]/40"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Data
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'overview', label: 'Analytics & Reports', icon: BarChart3 },
            { id: 'orders', label: `Orders (${data?.orders.length ?? 0})`, icon: Package },
            { id: 'products', label: `Products (${data?.products.length ?? 0})`, icon: Gift },
            { id: 'coupons', label: `Coupons (${data?.coupons.length ?? 0})`, icon: Tag },
            { id: 'hampers', label: `Custom Hampers (${data?.customHampers.length ?? 0})`, icon: Gift },
            { id: 'reviews', label: `Reviews (${data?.reviews.length ?? 0})`, icon: Star },
            { id: 'customers', label: `Customers (${data?.customers.length ?? 0})`, icon: Users },
            { id: 'banner', label: 'Homepage Banner', icon: ImageIcon },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-colors ${
                tab === t.id
                  ? 'bg-[#6E3A4D] text-white'
                  : 'bg-white border border-[#E9A8BA]/40 text-[#49363E] hover:bg-[#F8DDE5]/40'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {!data ? (
        <div className="bg-white rounded-3xl p-12 text-center text-sm text-[#49363E]/65">
          Loading live store metrics...
        </div>
      ) : (
        <>
          {/* OVERVIEW & SALES REPORTS */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
                {[
                  { label: 'Total Sales', value: formatInr(data.metrics.totalSalesInr) },
                  { label: 'Total Orders', value: String(data.metrics.totalOrders) },
                  { label: 'Pending Orders', value: String(data.metrics.pendingOrders) },
                  { label: 'Completed', value: String(data.metrics.completedOrders) },
                  { label: 'Customers', value: String(data.metrics.totalCustomers) },
                  { label: 'Avg Order Value', value: formatInr(data.metrics.averageOrderValueInr) },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="bg-white rounded-2xl border border-[#E9A8BA]/35 p-4 space-y-1"
                  >
                    <p className="text-xs text-[#49363E]/65">{kpi.label}</p>
                    <p className="font-serif text-2xl font-bold text-[#6E3A4D] tabular-nums">
                      {kpi.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white rounded-2xl border border-[#E9A8BA]/35 p-6 space-y-4">
                  <h2 className="font-serif text-2xl font-bold text-[#49363E]">
                    Revenue by Payment Channel
                  </h2>
                  <div className="space-y-3">
                    {Object.entries(data.revenueByMethod).length === 0 ? (
                      <p className="text-sm text-[#49363E]/60">No completed revenue yet.</p>
                    ) : (
                      Object.entries(data.revenueByMethod).map(([method, amount]) => {
                        const pct = data.metrics.totalSalesInr
                          ? Math.round((amount / data.metrics.totalSalesInr) * 100)
                          : 0;
                        return (
                          <div key={method} className="space-y-1">
                            <div className="flex justify-between text-xs font-semibold">
                              <span className="uppercase">{method}</span>
                              <span className="tabular-nums">
                                {formatInr(amount)} ({pct}%)
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-[#F8DDE5]">
                              <div
                                className="h-full rounded-full bg-[#6E3A4D]"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-[#E9A8BA]/35 p-6 space-y-4">
                  <h2 className="font-serif text-2xl font-bold text-[#49363E]">
                    Checkout & Fulfillment Controls
                  </h2>
                  <div className="flex items-center justify-between p-4 rounded-xl bg-[#FFF9F5] border border-[#D6B16D]/45">
                    <div>
                      <p className="text-sm font-semibold text-[#49363E]">Direct UPI QR Scanner</p>
                      <p className="text-xs text-[#49363E]/70">
                        Active Merchant UPI ID:{' '}
                        <span className="font-mono font-bold text-[#6E3A4D]">
                          {data.upiId || 'nissujaat@ptyes'}
                        </span>
                      </p>
                    </div>
                    <span className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#2C6B4F] text-white">
                      Active
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-4 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/35">
                    <div>
                      <p className="text-sm font-semibold text-[#49363E]">Cash on Delivery (COD)</p>
                      <p className="text-xs text-[#49363E]/65">
                        Allow customers to place COD orders at checkout
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleCod}
                      className={`px-4 py-2 rounded-full text-xs font-semibold ${
                        data.codEnabled
                          ? 'bg-[#2C6B4F] text-white'
                          : 'bg-[#49363E]/15 text-[#49363E]'
                      }`}
                    >
                      {data.codEnabled ? 'Enabled' : 'Disabled'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ORDER MANAGEMENT */}
          {tab === 'orders' && (
            <div className="space-y-4">
              {data.orders.map((order) => (
                <div
                  key={order.id}
                  className="bg-white rounded-2xl border border-[#E9A8BA]/35 p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="font-mono text-base font-bold text-[#6E3A4D]">
                        {order.orderNumber}
                      </p>
                      <p className="text-sm font-semibold text-[#49363E]">
                        {order.customerName} · {order.customerPhone} · {order.customerEmail}
                      </p>
                      <p className="text-xs text-[#49363E]/70">
                        {order.shippingAddress}, {order.city}, {order.state} — {order.pincode}
                      </p>
                      {order.upiTransactionRef && (
                        <p className="text-xs font-mono font-semibold text-[#6E3A4D] mt-1">
                          UPI UTR: {order.upiTransactionRef}
                        </p>
                      )}
                    </div>
                    <div className="text-right space-y-1.5">
                      <p className="text-xl font-bold text-[#49363E] tabular-nums">
                        {formatInr(order.totalInr)}
                      </p>
                      <p className="text-xs text-[#6E3A4D] uppercase font-semibold">
                        {order.paymentMethod} · {order.paymentStatus.replace('_', ' ')}
                      </p>
                      {order.paymentStatus === 'verification_pending' && (
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateOrder(order.id, {
                              paymentStatus: 'paid',
                              status: 'payment_confirmed',
                            })
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#2C6B4F] text-white text-xs font-semibold hover:bg-[#23563F]"
                        >
                          Verify UPI Paid
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-3 border-t border-[#F8DDE5]">
                    <select
                      aria-label={`Order status for ${order.orderNumber}`}
                      value={order.status}
                      onChange={(e) => handleUpdateOrder(order.id, { status: e.target.value })}
                      className="px-3 py-2 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-xs font-semibold"
                    >
                      {ORDER_TRACKING_STEPS.map((s) => (
                        <option key={s.key} value={s.key}>
                          {s.label}
                        </option>
                      ))}
                      <option value="cancelled">Cancelled</option>
                      <option value="refunded">Refunded</option>
                    </select>

                    <select
                      aria-label={`Payment status for ${order.orderNumber}`}
                      value={order.paymentStatus}
                      onChange={(e) => handleUpdateOrder(order.id, { paymentStatus: e.target.value })}
                      className="px-3 py-2 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-xs font-semibold"
                    >
                      <option value="pending">Payment Pending</option>
                      <option value="verification_pending">UPI Verification Pending</option>
                      <option value="cod_pending">COD Pending</option>
                      <option value="paid">Paid / Verified</option>
                      <option value="refunded">Refunded</option>
                    </select>

                    <input
                      type="text"
                      defaultValue={order.courierName || ''}
                      placeholder="Courier (e.g. BlueDart)"
                      onBlur={(e) => handleUpdateOrder(order.id, { courierName: e.target.value })}
                      className="px-3 py-2 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-xs"
                    />

                    <input
                      type="text"
                      defaultValue={order.trackingNumber || ''}
                      placeholder="Tracking AWB Number"
                      onBlur={(e) => handleUpdateOrder(order.id, { trackingNumber: e.target.value })}
                      className="px-3 py-2 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-xs font-mono"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* PRODUCT & CATEGORY MANAGEMENT */}
          {tab === 'products' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={handleSaveProduct}
                className="lg:col-span-5 bg-white rounded-3xl border border-[#E9A8BA]/35 p-6 space-y-3.5"
              >
                <h2 className="font-serif text-2xl font-bold text-[#49363E]">
                  {editingId ? 'Edit Hamper' : 'Add New Hamper'}
                </h2>
                <input
                  required
                  placeholder="Product Name"
                  value={prodForm.name}
                  onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <select
                    value={prodForm.categoryId}
                    onChange={(e) => setProdForm({ ...prodForm, categoryId: e.target.value })}
                    className="px-3 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-xs"
                  >
                    <option value="">Select Category</option>
                    {data.categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    placeholder="Occasion (e.g. Birthday)"
                    value={prodForm.occasion}
                    onChange={(e) => setProdForm({ ...prodForm, occasion: e.target.value })}
                    className="px-3 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-xs"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <input
                    type="number"
                    required
                    placeholder="MRP (INR)"
                    value={prodForm.priceInr}
                    onChange={(e) => setProdForm({ ...prodForm, priceInr: e.target.value })}
                    className="px-3 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-xs"
                  />
                  <input
                    type="number"
                    placeholder="Sale Price"
                    value={prodForm.discountPriceInr}
                    onChange={(e) => setProdForm({ ...prodForm, discountPriceInr: e.target.value })}
                    className="px-3 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-xs"
                  />
                  <input
                    type="number"
                    required
                    placeholder="Stock"
                    value={prodForm.stock}
                    onChange={(e) => setProdForm({ ...prodForm, stock: e.target.value })}
                    className="px-3 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-xs"
                  />
                </div>
                <input
                  placeholder="Short Tagline"
                  value={prodForm.shortDescription}
                  onChange={(e) => setProdForm({ ...prodForm, shortDescription: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-xs"
                />
                <textarea
                  required
                  rows={3}
                  placeholder="Full Description"
                  value={prodForm.description}
                  onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-xs"
                />
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-[#49363E]">
                    Select Studio Photo or Upload Image
                  </label>
                  <select
                    value={IMAGE_PRESETS.some((p) => p.url === prodForm.imageUrl) ? prodForm.imageUrl : ''}
                    onChange={(e) => e.target.value && setProdForm({ ...prodForm, imageUrl: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-xs"
                  >
                    {IMAGE_PRESETS.map((p) => (
                      <option key={p.url} value={p.url}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                  <input type="file" accept="image/*" onChange={handleProductFile} className="text-xs" />
                </div>
                <div className="flex flex-wrap gap-3 text-xs">
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={prodForm.isBestSeller}
                      onChange={(e) => setProdForm({ ...prodForm, isBestSeller: e.target.checked })}
                    />
                    Best Seller
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={prodForm.isTrending}
                      onChange={(e) => setProdForm({ ...prodForm, isTrending: e.target.checked })}
                    />
                    Trending
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={prodForm.isNewArrival}
                      onChange={(e) => setProdForm({ ...prodForm, isNewArrival: e.target.checked })}
                    />
                    New Arrival
                  </label>
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-full bg-[#6E3A4D] text-white text-xs font-semibold hover:bg-[#582D3D]"
                >
                  {editingId ? 'Save Product Changes' : 'Publish Product'}
                </button>
              </form>

              <div className="lg:col-span-7 space-y-4">
                <form onSubmit={handleAddCategory} className="bg-white rounded-2xl border border-[#E9A8BA]/35 p-4 flex gap-2">
                  <input
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="Add new category (e.g. Bridesmaid Hampers)"
                    className="flex-1 px-3.5 py-2 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-xs"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-[#49363E] text-white text-xs font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" /> Category
                  </button>
                </form>

                <div className="space-y-2.5">
                  {data.products.map((p) => (
                    <div
                      key={p.id}
                      className="bg-white rounded-2xl border border-[#E9A8BA]/30 p-4 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-[#49363E] truncate">{p.name}</p>
                        <p className="text-xs text-[#49363E]/65 tabular-nums">
                          {formatInr(p.discountPriceInr ?? p.priceInr)} · Stock: {p.stock} · {p.occasion}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(p.id);
                            setProdForm({
                              name: p.name,
                              categoryId: String(p.categoryId || ''),
                              shortDescription: p.shortDescription,
                              description: p.description,
                              priceInr: String(p.priceInr),
                              discountPriceInr: p.discountPriceInr ? String(p.discountPriceInr) : '',
                              stock: String(p.stock),
                              occasion: p.occasion,
                              imageUrl: p.images[0] || IMAGE_PRESETS[0].url,
                              isBestSeller: p.isBestSeller,
                              isTrending: p.isTrending,
                              isNewArrival: p.isNewArrival,
                            });
                          }}
                          aria-label={`Edit ${p.name}`}
                          className="p-2 rounded-lg bg-[#FFF9F5] text-[#6E3A4D] hover:bg-[#F8DDE5]"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(p.id)}
                          aria-label={`Delete ${p.name}`}
                          className="p-2 rounded-lg bg-[#FFF9F5] text-[#A63446] hover:bg-[#A63446]/10"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* COUPONS */}
          {tab === 'coupons' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={handleCreateCoupon}
                className="lg:col-span-5 bg-white rounded-3xl border border-[#E9A8BA]/35 p-6 space-y-3"
              >
                <h2 className="font-serif text-2xl font-bold text-[#49363E]">Create Discount Coupon</h2>
                <input
                  required
                  placeholder="Code (e.g. ROSE20)"
                  value={couponForm.code}
                  onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm font-mono"
                />
                <input
                  placeholder="Description"
                  value={couponForm.description}
                  onChange={(e) => setCouponForm({ ...couponForm, description: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={couponForm.discountType}
                    onChange={(e) =>
                      setCouponForm({ ...couponForm, discountType: e.target.value as 'percent' | 'flat' })
                    }
                    className="px-3 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-xs"
                  >
                    <option value="percent">Percentage (%)</option>
                    <option value="flat">Flat Amount (₹)</option>
                  </select>
                  <input
                    type="number"
                    required
                    placeholder="Value"
                    value={couponForm.discountValue}
                    onChange={(e) => setCouponForm({ ...couponForm, discountValue: e.target.value })}
                    className="px-3 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    placeholder="Min Order (₹)"
                    value={couponForm.minOrderInr}
                    onChange={(e) => setCouponForm({ ...couponForm, minOrderInr: e.target.value })}
                    className="px-3 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-xs"
                  />
                  <input
                    type="number"
                    placeholder="Max Discount (₹)"
                    value={couponForm.maxDiscountInr}
                    onChange={(e) => setCouponForm({ ...couponForm, maxDiscountInr: e.target.value })}
                    className="px-3 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-full bg-[#6E3A4D] text-white text-xs font-semibold"
                >
                  Save Coupon
                </button>
              </form>

              <div className="lg:col-span-7 space-y-3">
                {data.coupons.map((c) => (
                  <div
                    key={c.id}
                    className="bg-white rounded-2xl border border-[#E9A8BA]/35 p-4 flex items-center justify-between gap-4"
                  >
                    <div>
                      <p className="font-mono font-bold text-[#6E3A4D]">{c.code}</p>
                      <p className="text-xs text-[#49363E]/70">
                        {c.discountType === 'percent' ? `${c.discountValue}% off` : formatInr(c.discountValue)}{' '}
                        · Min {formatInr(c.minOrderInr)} · Used {c.usedCount} times
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await authFetch(`/api/admin/coupons/${c.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ isActive: !c.isActive }),
                          });
                          loadAdminOverview();
                        }}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold ${
                          c.isActive ? 'bg-[#2C6B4F] text-white' : 'bg-[#49363E]/15 text-[#49363E]'
                        }`}
                      >
                        {c.isActive ? 'Active' : 'Paused'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await authFetch(`/api/admin/coupons/${c.id}`, { method: 'DELETE' });
                          loadAdminOverview();
                        }}
                        aria-label={`Delete coupon ${c.code}`}
                        className="p-2 text-[#A63446]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* CUSTOM HAMPERS */}
          {tab === 'hampers' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {data.customHampers.length === 0 ? (
                <p className="text-sm text-[#49363E]/65">No bespoke custom hampers saved yet.</p>
              ) : (
                data.customHampers.map((h) => (
                  <div key={h.id} className="bg-white rounded-2xl border border-[#E9A8BA]/35 p-5 space-y-2">
                    <div className="flex justify-between">
                      <h3 className="font-serif text-xl font-bold text-[#49363E]">{h.name}</h3>
                      <span className="font-bold text-[#6E3A4D] tabular-nums">
                        {formatInr(h.totalPriceInr)}
                      </span>
                    </div>
                    <p className="text-xs text-[#49363E]/65">
                      {h.boxStyle} · {h.boxColor} · Status: {h.status}
                    </p>
                    {h.customMessage && (
                      <p className="text-xs italic text-[#49363E]/80">Note: “{h.customMessage}”</p>
                    )}
                    <ul className="text-xs text-[#49363E]/75">
                      {h.items.map((it) => (
                        <li key={it.id}>
                          • {it.itemName} × {it.quantity}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))
              )}
            </div>
          )}

          {/* REVIEWS */}
          {tab === 'reviews' && (
            <div className="space-y-3">
              {data.reviews.map((r) => (
                <div
                  key={r.id}
                  className="bg-white rounded-2xl border border-[#E9A8BA]/35 p-4 flex items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#49363E]">
                      {r.authorName} ({r.rating}★) · {r.authorLocation}
                    </p>
                    <p className="text-xs text-[#49363E]/75 mt-1">{r.comment}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        await authFetch(`/api/admin/reviews/${r.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ isApproved: !r.isApproved }),
                        });
                        loadAdminOverview();
                      }}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold ${
                        r.isApproved ? 'bg-[#2C6B4F] text-white' : 'bg-[#49363E]/15 text-[#49363E]'
                      }`}
                    >
                      {r.isApproved ? 'Published' : 'Hidden'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await authFetch(`/api/admin/reviews/${r.id}`, { method: 'DELETE' });
                        loadAdminOverview();
                      }}
                      aria-label={`Delete review by ${r.authorName}`}
                      className="p-2 text-[#A63446]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* CUSTOMERS */}
          {tab === 'customers' && (
            <div className="bg-white rounded-2xl border border-[#E9A8BA]/35 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#FFF9F5] text-xs uppercase text-[#49363E]/65 border-b border-[#E9A8BA]/30">
                  <tr>
                    <th className="px-5 py-3">Name</th>
                    <th className="px-5 py-3">Email</th>
                    <th className="px-5 py-3">Phone</th>
                    <th className="px-5 py-3">Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F8DDE5]">
                  {data.customers.map((c) => (
                    <tr key={c.id}>
                      <td className="px-5 py-3 font-medium text-[#49363E]">{c.fullName}</td>
                      <td className="px-5 py-3 text-[#49363E]/80">{c.email}</td>
                      <td className="px-5 py-3 tabular-nums text-[#49363E]/80">{c.phone || '—'}</td>
                      <td className="px-5 py-3 capitalize text-xs font-semibold text-[#6E3A4D]">{c.role}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* HOMEPAGE BANNER */}
          {tab === 'banner' && (
            <form
              onSubmit={handleSaveBanner}
              className="max-w-2xl bg-white rounded-3xl border border-[#E9A8BA]/35 p-6 sm:p-7 space-y-4"
            >
              <h2 className="font-serif text-2xl font-bold text-[#49363E]">
                Live Homepage Hero & Announcement Bar
              </h2>
              <div>
                <label className="block text-xs font-semibold text-[#49363E] mb-1">
                  Announcement Bar Text
                </label>
                <input
                  value={bannerForm.announcementText}
                  onChange={(e) => setBannerForm({ ...bannerForm, announcementText: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#49363E] mb-1">
                  Hero Headline
                </label>
                <input
                  value={bannerForm.headline}
                  onChange={(e) => setBannerForm({ ...bannerForm, headline: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#49363E] mb-1">
                  Hero Subtitle
                </label>
                <textarea
                  rows={2}
                  value={bannerForm.subtitle}
                  onChange={(e) => setBannerForm({ ...bannerForm, subtitle: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  value={bannerForm.ctaPrimaryText}
                  onChange={(e) => setBannerForm({ ...bannerForm, ctaPrimaryText: e.target.value })}
                  className="px-4 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm"
                />
                <input
                  value={bannerForm.ctaSecondaryText}
                  onChange={(e) => setBannerForm({ ...bannerForm, ctaSecondaryText: e.target.value })}
                  className="px-4 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm"
                />
              </div>
              <button
                type="submit"
                className="px-7 py-3 rounded-full bg-[#6E3A4D] text-white text-sm font-semibold hover:bg-[#582D3D]"
              >
                Publish Homepage Changes
              </button>
            </form>
          )}
        </>
      )}
    </div>
  );
}
