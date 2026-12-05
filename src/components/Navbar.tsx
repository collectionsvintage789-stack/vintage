import React, { useState } from 'react';
import {
  Heart,
  LogIn,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  ShoppingBag,
  Store,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { STORE_LOGO, WHATSAPP_DISPLAY, WHATSAPP_NUMBER } from '../data/products';
import { CategoryId } from '../types';

export type AppView = 'store' | 'admin' | 'attendant' | 'client';

interface NavbarProps {
  cartCount: number;
  wishlistCount: number;
  wishlistOnly: boolean;
  searchQuery: string;
  activeView: AppView;
  categories?: { id: string; label: string }[];
  onSearchChange: (q: string) => void;
  onOpenCart: () => void;
  onToggleWishlistOnly: () => void;
  onSelectCategory: (cat: CategoryId) => void;
  onOpenAuth: () => void;
  onSwitchView: (view: AppView) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  cartCount,
  wishlistCount,
  wishlistOnly,
  searchQuery,
  activeView,
  categories,
  onSearchChange,
  onOpenCart,
  onToggleWishlistOnly,
  onSelectCategory,
  onOpenAuth,
  onSwitchView,
}) => {
  const { userAccount, signOut } = useAuth();
  const [showBanner, setShowBanner] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navCategories = categories && categories.length > 0
    ? categories.slice(0, 4)
    : [
        { id: 'bodysuits', label: 'Bodysuits' },
        { id: 'shapewear', label: 'Shapers' },
        { id: 'shorts', label: 'Shorts' },
        { id: 'tanks', label: 'Muscle Tanks' },
      ];

  const scrollToSection = (id: string, category?: CategoryId) => {
    if (activeView !== 'store') {
      onSwitchView('store');
    }
    if (category) {
      onSelectCategory(category);
    }
    setMobileMenuOpen(false);
    setTimeout(() => {
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    }, 30);
  };

  const getPortalTarget = (): { view: AppView; label: string; Icon: React.ComponentType<{ className?: string }> } | null => {
    if (!userAccount) return null;
    if (userAccount.role === 'admin') {
      return { view: 'admin', label: 'Admin Portal', Icon: ShieldCheck };
    }
    if (userAccount.role === 'attendant' && userAccount.attendantApproved) {
      return { view: 'attendant', label: 'Attendant Desk', Icon: UserCheck };
    }
    return { view: 'client', label: 'My Account', Icon: User };
  };

  const portalInfo = getPortalTarget();

  return (
    <div className="sticky top-0 z-40 bg-white border-b border-zinc-200/80">
      {showBanner && (
        <div className="bg-[#E86C1C] text-white h-9 px-4 flex items-center justify-between text-xs font-medium">
          <div className="max-w-[1400px] mx-auto w-full flex items-center justify-center gap-6 overflow-hidden">
            <span className="whitespace-nowrap truncate">
              Fast Delivery Across Kenya · Order Directly on WhatsApp ({WHATSAPP_DISPLAY})
            </span>
            <span className="hidden md:inline text-white/60" aria-hidden="true">
              /
            </span>
            <span className="hidden md:inline whitespace-nowrap">
              New Season Lace Bodysuits, Shapers &amp; Tailored Shorts
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowBanner(false)}
            aria-label="Dismiss announcement"
            className="p-1 text-white/80 hover:text-white transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <header className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-6">
        {/* Zone 1: Brand Logo & Wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onSwitchView('store');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="flex items-center gap-3 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E86C1C] rounded-md"
        >
          <span className="bg-black rounded-md px-2 py-1 flex items-center justify-center shrink-0">
            <img
              src={STORE_LOGO}
              alt="Seasons Vintage logo"
              referrerPolicy="no-referrer"
              className="h-7 w-auto object-contain"
            />
          </span>
          <span className="font-display font-bold text-lg tracking-tight text-zinc-900 whitespace-nowrap shrink-0">
            Seasons Vintage
          </span>
        </a>

        {/* Zone 2: Concise Single-Line Navigation */}
        <nav
          aria-label="Main navigation"
          className="hidden lg:flex items-center gap-6 text-sm font-medium text-zinc-700"
        >
          <button
            type="button"
            onClick={() => scrollToSection('catalog', 'all')}
            className="hover:text-[#E86C1C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Shop All
          </button>
          {navCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => scrollToSection('catalog', cat.id)}
              className="hover:text-[#E86C1C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {cat.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Auth, Store Controls & Bag */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {activeView === 'store' && (
            <>
              <button
                type="button"
                onClick={() => {
                  setSearchOpen((prev) => !prev);
                  if (!searchOpen) {
                    setTimeout(() => document.getElementById('store-search-input')?.focus(), 50);
                  }
                }}
                aria-label="Search products"
                className={`p-2 rounded-lg transition-colors cursor-pointer ${
                  searchOpen ? 'bg-zinc-100 text-zinc-900' : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100'
                }`}
              >
                <Search className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  onToggleWishlistOnly();
                  scrollToSection('catalog');
                }}
                aria-label="View saved items"
                className={`relative p-2 rounded-lg transition-colors cursor-pointer ${
                  wishlistOnly
                    ? 'bg-[#E86C1C]/10 text-[#E86C1C]'
                    : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100'
                }`}
              >
                <Heart className={`w-4 h-4 ${wishlistOnly ? 'fill-[#E86C1C]' : ''}`} />
                {wishlistCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 bg-zinc-900 text-white text-[10px] font-semibold rounded-full flex items-center justify-center tabular-nums">
                    {wishlistCount}
                  </span>
                )}
              </button>
            </>
          )}

          {/* Account / Portal Switch */}
          {!userAccount ? (
            <button
              type="button"
              onClick={onOpenAuth}
              aria-label="Sign in"
              title="Sign in"
              className="p-2 rounded-lg text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 transition-colors shrink-0 cursor-pointer"
            >
              <User className="w-4 h-4" />
            </button>
          ) : (
            <div className="hidden sm:flex items-center gap-1.5 shrink-0">
              {activeView !== 'store' ? (
                <button
                  type="button"
                  onClick={() => onSwitchView('store')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-300 bg-white hover:border-zinc-900 text-zinc-800 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Store className="w-3.5 h-3.5 text-[#E86C1C]" />
                  <span>Storefront</span>
                </button>
              ) : (
                portalInfo && (
                  <button
                    type="button"
                    onClick={() => onSwitchView(portalInfo.view)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-300 bg-white hover:border-zinc-900 text-zinc-800 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <portalInfo.Icon className="w-3.5 h-3.5 text-[#E86C1C]" />
                    <span>{portalInfo.label}</span>
                  </button>
                )
              )}

              <button
                type="button"
                onClick={() => {
                  signOut();
                  onSwitchView('store');
                }}
                aria-label="Sign out"
                title={`Sign out (${userAccount.email})`}
                className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-zinc-900 hover:bg-[#E86C1C] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Bag</span>
            <span className="tabular-nums">({cartCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle menu"
            className="lg:hidden p-2 rounded-lg text-zinc-700 hover:bg-zinc-100 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Expandable Search Bar */}
      {searchOpen && activeView === 'store' && (
        <div className="border-t border-zinc-200/80 bg-zinc-50 px-4 sm:px-6 lg:px-8 py-3">
          <div className="max-w-[1400px] mx-auto flex items-center gap-3">
            <Search className="w-4 h-4 text-zinc-400 shrink-0" />
            <input
              id="store-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => {
                onSearchChange(e.target.value);
                const el = document.getElementById('catalog');
                if (el && e.target.value.length === 1) {
                  el.scrollIntoView({ behavior: 'smooth' });
                }
              }}
              placeholder="Search lace bodysuits, shapers, shorts, muscle tanks, leopard pants..."
              className="w-full bg-transparent text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="text-xs font-medium text-zinc-500 hover:text-zinc-900 whitespace-nowrap cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      )}

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-zinc-200 bg-white px-4 py-4 space-y-1">
          {!userAccount ? (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAuth();
              }}
              aria-label="Sign in"
              className="w-full flex items-center gap-2 px-3 py-2.5 text-sm font-semibold text-[#E86C1C] hover:bg-zinc-50 rounded-lg"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In</span>
            </button>
          ) : (
            <div className="pb-2 mb-2 border-b border-zinc-100 space-y-1">
              {portalInfo && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onSwitchView(activeView === 'store' ? portalInfo.view : 'store');
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2.5 text-sm font-semibold text-[#E86C1C] hover:bg-zinc-50 rounded-lg"
                >
                  <portalInfo.Icon className="w-4 h-4" />
                  <span>{activeView === 'store' ? portalInfo.label : 'Back to Storefront'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  signOut();
                  onSwitchView('store');
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-50 rounded-lg"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out ({userAccount.displayName})</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => scrollToSection('catalog', 'all')}
            className="block w-full text-left px-3 py-2.5 text-sm font-medium text-zinc-800 hover:bg-zinc-50 rounded-lg"
          >
            All Categories
          </button>
          {(categories && categories.length > 0
            ? categories
            : [
                { id: 'bodysuits', label: 'Lace Bodysuits' },
                { id: 'shapewear', label: 'Seamless Shapers' },
                { id: 'shorts', label: 'High-Waist Shorts' },
                { id: 'tanks', label: 'Muscle Tanks' },
                { id: 'tops-pants', label: 'Tops & Flare Pants' },
              ]
          ).map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => scrollToSection('catalog', cat.id)}
              className="block w-full text-left px-3 py-2.5 text-sm font-medium text-zinc-800 hover:bg-zinc-50 rounded-lg"
            >
              {cat.label}
            </button>
          ))}
          <a
            href={`https://wa.me/${WHATSAPP_NUMBER}`}
            target="_blank"
            rel="noopener noreferrer"
            className="block w-full text-left px-3 py-2.5 text-sm font-semibold text-[#E86C1C] hover:bg-zinc-50 rounded-lg"
          >
            Chat on WhatsApp ({WHATSAPP_DISPLAY})
          </a>
        </div>
      )}
    </div>
  );
};
