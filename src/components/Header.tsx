import { useState } from 'react';
import {
  Heart,
  Menu,
  Search,
  ShieldCheck,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import type { PageRoute, UserProfile } from '../types/store';

interface HeaderProps {
  announcementText: string;
  currentRoute: PageRoute;
  cartCount: number;
  wishlistCount: number;
  user: UserProfile | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSearchSubmit: (q: string) => void;
  onNavigate: (route: PageRoute, opts?: { category?: string }) => void;
}

export function Header({
  announcementText,
  currentRoute,
  cartCount,
  wishlistCount,
  user,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  onNavigate,
}: HeaderProps) {
  const [announcementVisible, setAnnouncementVisible] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const navItems: { label: string; route: PageRoute; category?: string }[] = [
    { label: 'Home', route: 'home' },
    { label: 'Shop', route: 'shop', category: 'all' },
    { label: 'Birthday', route: 'shop', category: 'birthday-hampers' },
    { label: 'Anniversary', route: 'shop', category: 'anniversary-hampers' },
    { label: 'Custom Hampers', route: 'builder' },
    { label: 'Contact', route: 'contact' },
  ];

  const handleNavClick = (item: { route: PageRoute; category?: string }) => {
    setMobileMenuOpen(false);
    onNavigate(item.route, item.category ? { category: item.category } : undefined);
  };

  return (
    <div className="sticky top-0 z-40 bg-[#FFF9F5]/95 backdrop-blur-md border-b border-[#E9A8BA]/30">
      {announcementVisible && (
        <div className="bg-gradient-to-r from-[#6E3A4D] via-[#83465C] to-[#6E3A4D] text-[#FFF9F5] text-xs sm:text-[13px] py-2 px-4">
          <div className="max-w-7xl mx-auto flex items-center justify-center relative">
            <p className="font-medium tracking-wide text-center pr-6">{announcementText}</p>
            <button
              type="button"
              onClick={() => setAnnouncementVisible(false)}
              aria-label="Dismiss announcement"
              className="absolute right-0 p-1 text-[#F8DDE5] hover:text-white transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <header className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-2 sm:gap-4 lg:gap-8">
        {/* Zone 1: Brand Wordmark */}
        <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="lg:hidden p-2 -ml-1 text-[#49363E] hover:text-[#6E3A4D] rounded-lg focus-visible:outline-2 focus-visible:outline-[#D6B16D] shrink-0"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="font-serif text-[17px] sm:text-2xl font-bold tracking-[0.08em] sm:tracking-[0.14em] text-[#49363E] hover:text-[#6E3A4D] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#D6B16D]"
          >
            HAMPER MAKER
          </button>
        </div>

        {/* Zone 2: Clean Single-Line Navigation */}
        <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-6 xl:gap-7">
          {navItems.map((item) => {
            const isActive =
              currentRoute === item.route &&
              (item.route !== 'shop' || item.label === 'Shop');
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => handleNavClick(item)}
                className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  isActive
                    ? 'text-[#6E3A4D] border-[#D6B16D]'
                    : 'text-[#49363E]/80 border-transparent hover:text-[#6E3A4D] hover:border-[#E9A8BA]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Search, Wishlist, Cart & Account */}
        <div className="flex items-center gap-0.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label="Search hampers"
            className="p-2 sm:p-2.5 text-[#49363E] hover:text-[#6E3A4D] hover:bg-[#F8DDE5]/50 rounded-full transition-colors"
          >
            <Search className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('account')}
            aria-label={`Wishlist (${wishlistCount} saved)`}
            className="relative p-2 sm:p-2.5 text-[#49363E] hover:text-[#6E3A4D] hover:bg-[#F8DDE5]/50 rounded-full transition-colors"
          >
            <Heart className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
            {wishlistCount > 0 && (
              <span className="absolute top-0.5 right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#E9A8BA] text-[#49363E] text-[10px] font-bold flex items-center justify-center tabular-nums">
                {wishlistCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('cart')}
            aria-label={`Shopping bag (${cartCount} items)`}
            className="relative p-2 sm:p-2.5 text-[#49363E] hover:text-[#6E3A4D] hover:bg-[#F8DDE5]/50 rounded-full transition-colors"
          >
            <ShoppingBag className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
            {cartCount > 0 && (
              <span
                data-testid="cart-badge-count"
                className="absolute top-0.5 right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#6E3A4D] text-white text-[10px] font-bold flex items-center justify-center tabular-nums"
              >
                {cartCount}
              </span>
            )}
          </button>

          {user?.role === 'admin' && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              aria-label="Open Admin Dashboard"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#6E3A4D] bg-[#F8DDE5] hover:bg-[#E9A8BA]/60 rounded-full transition-colors whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Admin
            </button>
          )}

          <button
            type="button"
            onClick={() => onNavigate('account')}
            aria-label={user ? `Account (${user.fullName})` : 'Sign In'}
            className="inline-flex items-center justify-center gap-2 p-2 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-medium text-white bg-[#6E3A4D] hover:bg-[#582D3D] rounded-full transition-colors whitespace-nowrap shrink-0"
          >
            <User className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            <span className="hidden sm:inline">{user ? user.fullName.split(' ')[0] : 'Sign In'}</span>
          </button>
        </div>
      </header>

      {/* Expandable Search Bar */}
      {searchOpen && (
        <div className="border-t border-[#E9A8BA]/25 bg-white px-4 py-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSearchSubmit(searchQuery);
              setSearchOpen(false);
            }}
            className="max-w-2xl mx-auto flex items-center gap-2"
          >
            <label htmlFor="header-search-input" className="sr-only">
              Search gift hampers
            </label>
            <Search className="w-4 h-4 text-[#49363E]/50 shrink-0" />
            <input
              id="header-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search birthday hampers, Belgian chocolates, velvet rose boxes..."
              className="flex-1 bg-transparent text-sm text-[#49363E] placeholder:text-[#49363E]/45 focus:outline-none py-1.5"
              autoFocus
            />
            <button
              type="submit"
              className="px-4 py-1.5 text-xs font-semibold bg-[#6E3A4D] text-white rounded-full hover:bg-[#582D3D] transition-colors whitespace-nowrap"
            >
              Search
            </button>
            <button
              type="button"
              onClick={() => setSearchOpen(false)}
              aria-label="Close search"
              className="p-1.5 text-[#49363E]/60 hover:text-[#49363E]"
            >
              <X className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-[#E9A8BA]/30 bg-[#FFF9F5] px-4 py-4 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => handleNavClick(item)}
              className="w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium text-[#49363E] hover:bg-[#F8DDE5]/60 transition-colors"
            >
              {item.label}
            </button>
          ))}
          <div className="pt-2 mt-2 border-t border-[#E9A8BA]/25 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate('tracking');
              }}
              className="flex-1 py-2.5 px-3 text-center text-xs font-semibold rounded-xl border border-[#E9A8BA] text-[#6E3A4D]"
            >
              Track Order
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate('admin');
              }}
              className="flex-1 py-2.5 px-3 text-center text-xs font-semibold rounded-xl bg-[#F8DDE5] text-[#6E3A4D]"
            >
              Admin Panel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
