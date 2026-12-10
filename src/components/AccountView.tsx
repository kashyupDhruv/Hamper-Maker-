import { useEffect, useState } from 'react';
import {
  Gift,
  Heart,
  LogOut,
  MapPin,
  Package,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  User,
} from 'lucide-react';
import {
  authFetch,
  logOutFirebase,
  setInMemorySessionToken,
  signInWithGoogle,
} from '../lib/firebase';
import { formatInr } from '../lib/pricing';
import type {
  CartItem,
  OrderRecord,
  PageRoute,
  Product,
  SavedAddress,
  SavedCustomHamper,
  UserProfile,
} from '../types/store';
import { LuxuryImage } from './LuxuryImage';

interface AccountViewProps {
  user: UserProfile | null;
  products: Product[];
  wishlistIds: number[];
  onAuthUpdated: (user: UserProfile | null) => void;
  onToggleWishlist: (id: number) => void;
  onAddProductToCart: (product: Product) => void;
  onAddSavedCustomToCart: (item: CartItem) => void;
  onTrackOrder: (orderNumber: string, mobile: string) => void;
  onNavigate: (route: PageRoute) => void;
}

export function AccountView({
  user,
  products,
  wishlistIds,
  onAuthUpdated,
  onToggleWishlist,
  onAddProductToCart,
  onAddSavedCustomToCart,
  onTrackOrder,
  onNavigate,
}: AccountViewProps) {
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [busy, setBusy] = useState(false);

  const [tab, setTab] = useState<'profile' | 'orders' | 'addresses' | 'wishlist' | 'hampers'>('orders');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [savedHampers, setSavedHampers] = useState<SavedCustomHamper[]>([]);
  const [profileName, setProfileName] = useState(user?.fullName || '');
  const [profilePhone, setProfilePhone] = useState(user?.phone || '');
  const [profileMsg, setProfileMsg] = useState('');

  const [newAddr, setNewAddr] = useState({
    label: 'Home',
    fullName: '',
    phone: '',
    addressLine: '',
    city: '',
    state: '',
    pincode: '',
  });
  const [addrError, setAddrError] = useState('');

  const loadDashboard = async () => {
    try {
      const res = await authFetch('/api/me/dashboard');
      if (!res.ok) return;
      const data = await res.json();
      setOrders(data.orders || []);
      setAddresses(data.addresses || []);
      setSavedHampers(data.customHampers || []);
      if (data.user) {
        setProfileName(data.user.fullName || '');
        setProfilePhone(data.user.phone || '');
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (user) {
      loadDashboard();
    }
  }, [user]);

  const handleGoogleSignIn = async () => {
    setAuthError('');
    setBusy(true);
    try {
      setInMemorySessionToken(null);
      await signInWithGoogle();
      const res = await authFetch('/api/auth/me');
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Could not complete Google sign-in.');
      } else {
        onAuthUpdated(data.user);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in was cancelled.');
    } finally {
      setBusy(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setBusy(true);
    try {
      const endpoint = authMode === 'signup' ? '/api/auth/register' : '/api/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          authMode === 'signup' ? { fullName, email, phone, password } : { email, password },
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Authentication failed.');
      } else {
        setInMemorySessionToken(data.token);
        onAuthUpdated(data.user);
      }
    } catch {
      setAuthError('Connection error. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    setInMemorySessionToken(null);
    await logOutFirebase().catch(() => {});
    onAuthUpdated(null);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg('');
    const res = await authFetch('/api/me/profile', {
      method: 'PATCH',
      body: JSON.stringify({ fullName: profileName, phone: profilePhone }),
    });
    const data = await res.json();
    if (!res.ok) {
      setProfileMsg(data.error || 'Update failed.');
    } else {
      onAuthUpdated(data.user);
      setProfileMsg('Profile saved successfully.');
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddrError('');
    const res = await authFetch('/api/me/addresses', {
      method: 'POST',
      body: JSON.stringify(newAddr),
    });
    const data = await res.json();
    if (!res.ok) {
      setAddrError(data.error || 'Could not save address.');
    } else {
      setAddresses((prev) => [data.address, ...prev]);
      setNewAddr({
        label: 'Home',
        fullName: '',
        phone: '',
        addressLine: '',
        city: '',
        state: '',
        pincode: '',
      });
    }
  };

  const handleDeleteAddress = async (id: number) => {
    await authFetch(`/api/me/addresses/${id}`, { method: 'DELETE' });
    setAddresses((prev) => prev.filter((a) => a.id !== id));
  };

  const wishlistedProducts = products.filter((p) => wishlistIds.includes(p.id));

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-14 sm:py-20">
        <div className="bg-white rounded-3xl border border-[#E9A8BA]/40 p-7 sm:p-9 shadow-[0_18px_48px_rgba(73,54,62,0.06)] space-y-6">
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#6E3A4D] mb-2">
              HAMPER MAKER Account
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#49363E]">
              {authMode === 'login' ? 'Welcome Back' : 'Create Your Account'}
            </h1>
            <p className="text-xs sm:text-sm text-[#49363E]/70 mt-2">
              Access your orders, saved delivery addresses, wishlist, and bespoke custom hampers.
            </p>
          </div>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={busy}
            className="w-full py-3 px-4 rounded-full border border-[#E9A8BA] bg-[#FFF9F5] hover:bg-[#F8DDE5]/50 text-sm font-semibold text-[#49363E] transition-colors"
          >
            Continue with Google
          </button>

          <div className="flex items-center gap-3 text-xs text-[#49363E]/45">
            <span className="h-px flex-1 bg-[#E9A8BA]/35" />
            <span>or with email</span>
            <span className="h-px flex-1 bg-[#E9A8BA]/35" />
          </div>

          <div className="flex p-1 bg-[#FFF9F5] rounded-full border border-[#E9A8BA]/30">
            <button
              type="button"
              onClick={() => setAuthMode('login')}
              className={`flex-1 py-2 rounded-full text-xs font-semibold transition-colors ${
                authMode === 'login' ? 'bg-[#6E3A4D] text-white' : 'text-[#49363E]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setAuthMode('signup')}
              className={`flex-1 py-2 rounded-full text-xs font-semibold transition-colors ${
                authMode === 'signup' ? 'bg-[#6E3A4D] text-white' : 'text-[#49363E]'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleEmailAuth} className="space-y-3.5">
            {authMode === 'signup' && (
              <>
                <div>
                  <label htmlFor="auth-fullname" className="block text-xs font-semibold text-[#49363E] mb-1">
                    Full Name
                  </label>
                  <input
                    id="auth-fullname"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="auth-phone" className="block text-xs font-semibold text-[#49363E] mb-1">
                    Mobile Number
                  </label>
                  <input
                    id="auth-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="10-digit mobile"
                    className="w-full px-4 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm"
                  />
                </div>
              </>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-semibold text-[#49363E] mb-1">
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-xs font-semibold text-[#49363E] mb-1">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm"
              />
            </div>

            {authError && (
              <p role="alert" className="text-xs text-[#A63446] font-medium">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-full bg-[#6E3A4D] text-white text-sm font-semibold hover:bg-[#582D3D] transition-colors disabled:opacity-60"
            >
              {busy ? 'Please wait...' : authMode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>

          <div className="pt-4 border-t border-[#F8DDE5] flex items-center justify-between text-xs text-[#49363E]/70">
            <button type="button" onClick={() => onNavigate('tracking')} className="hover:underline text-[#6E3A4D]">
              Track an order as guest
            </button>
            <button type="button" onClick={() => onNavigate('admin')} className="hover:underline text-[#6E3A4D]">
              Store Admin Login →
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#E9A8BA]/35">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#6E3A4D]">
            Customer Atelier Dashboard
          </p>
          <h1 className="font-serif text-4xl font-bold text-[#49363E] mt-1">
            Hello, {user.fullName}
          </h1>
          <p className="text-sm text-[#49363E]/70">{user.email}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {user.role === 'admin' && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#D6B16D] text-[#49363E] text-xs font-bold hover:bg-[#C79E54]"
            >
              <ShieldCheck className="w-4 h-4" />
              Open Admin Dashboard
            </button>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-[#E9A8BA] bg-white text-xs font-semibold text-[#49363E] hover:bg-[#F8DDE5]/40"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </div>

      {/* Dashboard Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'orders', label: `My Orders (${orders.length})`, icon: Package },
            { id: 'wishlist', label: `Wishlist (${wishlistedProducts.length})`, icon: Heart },
            { id: 'hampers', label: `Saved Custom Hampers (${savedHampers.length})`, icon: Gift },
            { id: 'addresses', label: `Saved Addresses (${addresses.length})`, icon: MapPin },
            { id: 'profile', label: 'Profile Information', icon: User },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold transition-colors ${
                tab === item.id
                  ? 'bg-[#6E3A4D] text-white'
                  : 'bg-white border border-[#E9A8BA]/40 text-[#49363E] hover:bg-[#F8DDE5]/40'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Orders Tab */}
      {tab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="bg-white rounded-3xl border border-[#E9A8BA]/30 p-10 text-center space-y-3">
              <p className="font-serif text-2xl font-bold text-[#49363E]">No Orders Yet</p>
              <p className="text-sm text-[#49363E]/70">Your placed gift hamper orders will appear here.</p>
              <button
                type="button"
                onClick={() => onNavigate('shop')}
                className="px-6 py-2.5 rounded-full bg-[#6E3A4D] text-white text-xs font-semibold"
              >
                Explore Hampers
              </button>
            </div>
          ) : (
            orders.map((order) => (
              <div
                key={order.id}
                className="bg-white rounded-2xl border border-[#E9A8BA]/30 p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#F8DDE5]">
                  <div>
                    <span className="font-mono text-base font-bold text-[#6E3A4D]">
                      {order.orderNumber}
                    </span>
                    <p className="text-xs text-[#49363E]/65">
                      {new Date(order.createdAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}{' '}
                      · Status: <strong className="capitalize">{order.status.replace(/_/g, ' ')}</strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-lg font-bold text-[#49363E] tabular-nums">
                      {formatInr(order.totalInr)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onTrackOrder(order.orderNumber, order.customerPhone)}
                      className="px-4 py-2 rounded-full bg-[#F8DDE5] text-[#6E3A4D] text-xs font-semibold hover:bg-[#E9A8BA]/60"
                    >
                      Track Order
                    </button>
                  </div>
                </div>
                <div className="space-y-1.5 text-sm">
                  {order.items.map((item) => (
                    <div key={item.id} className="flex justify-between text-[#49363E]/85">
                      <span>
                        {item.title} × {item.quantity}
                      </span>
                      <span className="tabular-nums">{formatInr(item.unitPriceInr * item.quantity)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Wishlist Tab */}
      {tab === 'wishlist' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {wishlistedProducts.length === 0 ? (
            <div className="col-span-full bg-white rounded-3xl border border-[#E9A8BA]/30 p-10 text-center">
              <p className="font-serif text-2xl font-bold text-[#49363E]">Your Wishlist is Empty</p>
              <p className="text-sm text-[#49363E]/70 mt-1">
                Tap the heart icon on any hamper to save it for upcoming celebrations.
              </p>
            </div>
          ) : (
            wishlistedProducts.map((p) => (
              <div key={p.id} className="bg-white rounded-2xl border border-[#E9A8BA]/30 overflow-hidden flex flex-col">
                <div className="aspect-[4/3]">
                  <LuxuryImage src={p.images[0] || ''} alt={p.name} className="w-full h-full object-cover" />
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <h3 className="font-serif text-xl font-bold text-[#49363E]">{p.name}</h3>
                    <p className="text-sm font-bold text-[#6E3A4D] tabular-nums mt-1">
                      {formatInr(p.discountPriceInr ?? p.priceInr)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => onAddProductToCart(p)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-full bg-[#6E3A4D] text-white text-xs font-semibold"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" /> Add to Bag
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleWishlist(p.id)}
                      aria-label={`Remove ${p.name} from wishlist`}
                      className="p-2 rounded-full border border-[#E9A8BA] text-[#A63446]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Saved Custom Hampers Tab */}
      {tab === 'hampers' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {savedHampers.length === 0 ? (
            <div className="col-span-full bg-white rounded-3xl border border-[#E9A8BA]/30 p-10 text-center space-y-3">
              <p className="font-serif text-2xl font-bold text-[#49363E]">No Saved Custom Hampers Yet</p>
              <button
                type="button"
                onClick={() => onNavigate('builder')}
                className="px-6 py-2.5 rounded-full bg-[#6E3A4D] text-white text-xs font-semibold"
              >
                Open Custom Hamper Builder
              </button>
            </div>
          ) : (
            savedHampers.map((h) => (
              <div key={h.id} className="bg-white rounded-2xl border border-[#E9A8BA]/35 p-6 space-y-3">
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <h3 className="font-serif text-2xl font-bold text-[#49363E]">{h.name}</h3>
                    <p className="text-xs text-[#49363E]/65">
                      {h.boxStyle} · {h.boxColor}
                    </p>
                  </div>
                  <span className="text-lg font-bold text-[#6E3A4D] tabular-nums">
                    {formatInr(h.totalPriceInr)}
                  </span>
                </div>
                <ul className="text-xs text-[#49363E]/80 space-y-1">
                  {h.items.map((it) => (
                    <li key={it.id}>
                      • {it.itemName} × {it.quantity}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() =>
                    onAddSavedCustomToCart({
                      key: `saved-custom-${h.id}-${Date.now()}`,
                      type: 'custom_hamper',
                      customHamperId: h.id,
                      title: h.name,
                      imageUrl: '/src/assets/images/hero_luxury_hamper_1796883681992.jpg',
                      unitPriceInr: h.totalPriceInr,
                      quantity: 1,
                      sizeLabel: `${h.boxStyle} · ${h.boxColor}`,
                      personalMessage: h.customMessage,
                      customizationSummary: h.items.map((i) => `${i.itemName} × ${i.quantity}`),
                    })
                  }
                  className="px-5 py-2.5 rounded-full bg-[#6E3A4D] text-white text-xs font-semibold hover:bg-[#582D3D]"
                >
                  Add Saved Hamper to Cart
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* Saved Addresses Tab */}
      {tab === 'addresses' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-3">
            {addresses.map((addr) => (
              <div
                key={addr.id}
                className="bg-white rounded-2xl border border-[#E9A8BA]/35 p-5 flex items-start justify-between gap-4"
              >
                <div className="text-sm space-y-1">
                  <p className="font-semibold text-[#6E3A4D]">{addr.label}</p>
                  <p className="font-medium text-[#49363E]">
                    {addr.fullName} · {addr.phone}
                  </p>
                  <p className="text-[#49363E]/75">
                    {addr.addressLine}, {addr.city}, {addr.state} — {addr.pincode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteAddress(addr.id)}
                  aria-label={`Delete ${addr.label} address`}
                  className="p-2 text-[#49363E]/50 hover:text-[#A63446]"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAddAddress}
            className="lg:col-span-5 bg-white rounded-3xl border border-[#E9A8BA]/35 p-6 space-y-3"
          >
            <h3 className="font-serif text-2xl font-bold text-[#49363E] flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#D6B16D]" /> Add New Address
            </h3>
            <input
              placeholder="Label (Home / Office / Mom's House)"
              value={newAddr.label}
              onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm"
            />
            <input
              placeholder="Full Name"
              required
              value={newAddr.fullName}
              onChange={(e) => setNewAddr({ ...newAddr, fullName: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm"
            />
            <input
              placeholder="10-digit Mobile Number"
              required
              value={newAddr.phone}
              onChange={(e) => setNewAddr({ ...newAddr, phone: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm"
            />
            <input
              placeholder="Street Address & Flat No."
              required
              value={newAddr.addressLine}
              onChange={(e) => setNewAddr({ ...newAddr, addressLine: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                placeholder="City"
                required
                value={newAddr.city}
                onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })}
                className="px-3 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm"
              />
              <input
                placeholder="State"
                required
                value={newAddr.state}
                onChange={(e) => setNewAddr({ ...newAddr, state: e.target.value })}
                className="px-3 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm"
              />
              <input
                placeholder="Pincode"
                required
                maxLength={6}
                value={newAddr.pincode}
                onChange={(e) => setNewAddr({ ...newAddr, pincode: e.target.value.replace(/\D/g, '') })}
                className="px-3 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm"
              />
            </div>
            {addrError && <p className="text-xs text-[#A63446]">{addrError}</p>}
            <button
              type="submit"
              className="w-full py-2.5 rounded-full bg-[#6E3A4D] text-white text-xs font-semibold hover:bg-[#582D3D]"
            >
              Save Address
            </button>
          </form>
        </div>
      )}

      {/* Profile Tab */}
      {tab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="max-w-lg bg-white rounded-3xl border border-[#E9A8BA]/35 p-6 sm:p-7 space-y-4"
        >
          <h2 className="font-serif text-2xl font-bold text-[#49363E]">Profile Details</h2>
          <div>
            <label htmlFor="prof-name" className="block text-xs font-semibold text-[#49363E] mb-1">
              Full Name
            </label>
            <input
              id="prof-name"
              type="text"
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm"
            />
          </div>
          <div>
            <label htmlFor="prof-phone" className="block text-xs font-semibold text-[#49363E] mb-1">
              Mobile Number
            </label>
            <input
              id="prof-phone"
              type="tel"
              value={profilePhone}
              onChange={(e) => setProfilePhone(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-[#FFF9F5] border border-[#E9A8BA]/60 text-sm"
            />
          </div>
          <button
            type="submit"
            className="px-6 py-2.5 rounded-full bg-[#6E3A4D] text-white text-xs font-semibold hover:bg-[#582D3D]"
          >
            Save Profile Changes
          </button>
          {profileMsg && <p className="text-xs text-[#2C6B4F] font-medium">{profileMsg}</p>}
        </form>
      )}
    </div>
  );
}
