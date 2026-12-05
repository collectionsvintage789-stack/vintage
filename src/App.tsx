import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Heart,
  Search,
  X,
} from 'lucide-react';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { AdminPortal } from './components/AdminPortal';
import { AttendantPortal } from './components/AttendantPortal';
import { AuthModal } from './components/AuthModal';
import { CartDrawer } from './components/CartDrawer';
import { ClientPortal } from './components/ClientPortal';
import { TrustAndFooter } from './components/Footer';
import { AppView, Navbar } from './components/Navbar';
import { ProductCard } from './components/ProductCard';
import { ProductModal } from './components/ProductModal';
import { useAuth } from './context/AuthContext';
import { CATEGORY_SECTIONS, PRODUCTS } from './data/products';
import { OperationType, db, handleFirestoreError } from './lib/firebase';
import {
  CartItem,
  CategoryId,
  CategoryRecord,
  Product,
  ProductVariant,
  UserRole,
} from './types';

const CART_STORAGE_KEY = 'seasons_vintage_cart_v1';
const WISHLIST_STORAGE_KEY = 'seasons_vintage_wishlist_v1';

interface CategoryShelfProps {
  title: string;
  products: Product[];
  wishlist: string[];
  onSeeAll: () => void;
  onToggleWishlist: (id: string) => void;
  onQuickView: (prod: Product, variant: ProductVariant) => void;
  onQuickAdd: (prod: Product, variant: ProductVariant) => void;
}

function CategoryShelf({
  title,
  products,
  wishlist,
  onSeeAll,
  onToggleWishlist,
  onQuickView,
  onQuickAdd,
}: CategoryShelfProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const scrollShelf = (dir: 'left' | 'right') => {
    const el = scrollRef.current;
    if (!el) return;
    const step = Math.max(280, el.clientWidth * 0.75);
    el.scrollBy({ left: dir === 'left' ? -step : step, behavior: 'smooth' });
  };

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-display font-bold text-base sm:text-lg text-zinc-900 tracking-tight">
          {title}
        </h2>
        <div className="flex items-center gap-2">
          {products.length > 5 && (
            <div className="hidden sm:flex items-center gap-1">
              <button
                type="button"
                onClick={() => scrollShelf('left')}
                aria-label={`Scroll ${title} left`}
                className="w-7 h-7 rounded-full bg-white border border-zinc-200 text-zinc-700 hover:border-zinc-400 flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollShelf('right')}
                aria-label={`Scroll ${title} right`}
                className="w-7 h-7 rounded-full bg-white border border-zinc-200 text-zinc-700 hover:border-zinc-400 flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={onSeeAll}
            className="text-xs font-semibold text-[#E86C1C] hover:text-zinc-900 transition-colors whitespace-nowrap cursor-pointer"
          >
            See all →
          </button>
        </div>
      </div>

      {/* Horizontal 6-card shelf */}
      <div
        ref={scrollRef}
        className="flex gap-3 overflow-x-auto pb-2 snap-x scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {products.map((product) => (
          <div
            key={product.id}
            className="w-[46%] sm:w-[31.5%] md:w-[23.8%] lg:w-[18.8%] xl:w-[15.9%] shrink-0 snap-start"
          >
            <ProductCard
              product={product}
              isWishlisted={wishlist.includes(product.id)}
              onToggleWishlist={onToggleWishlist}
              onQuickView={onQuickView}
              onQuickAdd={onQuickAdd}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function App() {
  const { userAccount } = useAuth();
  const [activeView, setActiveView] = useState<AppView>('store');
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [liveCategories, setLiveCategories] = useState<CategoryRecord[]>([]);
  const [liveProducts, setLiveProducts] = useState<Product[]>([]);

  const [selectedCategory, setSelectedCategory] = useState<CategoryId>('all');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc'>('featured');
  const [searchQuery, setSearchQuery] = useState('');
  const [wishlistOnly, setWishlistOnly] = useState(false);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [wishlist, setWishlist] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(WISHLIST_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [cartOpen, setCartOpen] = useState(false);
  const [modalProduct, setModalProduct] = useState<Product | null>(null);
  const [modalVariant, setModalVariant] = useState<ProductVariant | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Live Firestore listeners for categories and products
  useEffect(() => {
    const catQ = query(collection(db, 'categories'), orderBy('sortOrder', 'asc'), limit(50));
    const unsubCats = onSnapshot(
      catQ,
      (snap) => {
        setLiveCategories(snap.docs.map((d) => d.data() as CategoryRecord));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'categories')
    );

    const prodQ = query(collection(db, 'products'), limit(100));
    const unsubProds = onSnapshot(
      prodQ,
      (snap) => {
        setLiveProducts(snap.docs.map((d) => d.data() as Product));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'products')
    );

    return () => {
      unsubCats();
      unsubProds();
    };
  }, []);

  // Guard activeView when account changes or signs out
  useEffect(() => {
    if (!userAccount && activeView !== 'store') {
      setActiveView('store');
    } else if (activeView === 'admin' && userAccount?.role !== 'admin') {
      setActiveView('store');
    } else if (
      activeView === 'attendant' &&
      !(userAccount?.role === 'attendant' && userAccount.attendantApproved)
    ) {
      setActiveView('store');
    }
  }, [userAccount, activeView]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlist));
    } catch {
      // Ignore storage quota errors
    }
  }, [wishlist]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 2600);
  };

  // Effective storefront categories & products (Firestore if populated, else starter catalog)
  const effectiveCategories = useMemo(() => {
    const activeCats = liveCategories.filter((c) => c.active);
    if (activeCats.length > 0) {
      return activeCats.map((c) => ({ id: c.id, label: c.label }));
    }
    return CATEGORY_SECTIONS.map((s) => ({ id: s.id, label: s.title }));
  }, [liveCategories]);

  const effectiveProducts = useMemo(() => {
    if (liveProducts.length > 0) {
      return liveProducts.filter((p) => p.active !== false);
    }
    return PRODUCTS;
  }, [liveProducts]);

  const categoryFilterButtons = useMemo(
    () => [{ id: 'all', label: 'All Categories' }, ...effectiveCategories],
    [effectiveCategories]
  );

  const handleAddToCart = (
    product: Product,
    variant: ProductVariant,
    size: string,
    qty = 1
  ) => {
    const key = `${product.id}__${variant.id}__${size}`;
    setCart((prev) => {
      const existing = prev.find((item) => item.key === key);
      if (existing) {
        return prev.map((item) =>
          item.key === key ? { ...item, quantity: item.quantity + qty } : item
        );
      }
      return [
        ...prev,
        {
          key,
          productId: product.id,
          name: product.name,
          categoryLabel: product.categoryLabel,
          price: product.price,
          variantId: variant.id,
          colorName: variant.colorName,
          colorHex: variant.colorHex,
          size,
          image: variant.image,
          quantity: qty,
        },
      ];
    });
    showToast(`Added ${product.name} (${size}) to bag`);
  };

  const handleUpdateQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.key === key ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (key: string) => {
    setCart((prev) => prev.filter((item) => item.key !== key));
  };

  const handleToggleWishlist = (productId: string) => {
    setWishlist((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId]
    );
  };

  const handleSelectCategoryAndScroll = (category: CategoryId) => {
    setActiveView('store');
    setSelectedCategory(category);
    setWishlistOnly(false);
    setTimeout(() => {
      const el = document.getElementById('catalog');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    }, 30);
  };

  const handleAuthSuccess = (role: UserRole) => {
    if (role === 'admin') {
      setActiveView('admin');
      showToast('Signed in as Shop Owner Admin');
    } else if (role === 'attendant') {
      setActiveView('attendant');
      showToast('Signed in to Shop Attendant Desk');
    } else {
      showToast('Signed in successfully');
    }
  };

  const isShelfView =
    selectedCategory === 'all' &&
    !wishlistOnly &&
    !searchQuery.trim() &&
    sortBy === 'featured';

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = effectiveProducts.filter((p) => {
      if (selectedCategory !== 'all' && p.categoryId !== selectedCategory) {
        return false;
      }
      if (wishlistOnly && !wishlist.includes(p.id)) {
        return false;
      }

      if (q) {
        const haystack = [
          p.name,
          p.categoryLabel,
          p.description,
          ...p.variants.map((v) => v.colorName),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => a.price - b.price);
    }
    if (sortBy === 'price-desc') {
      return [...list].sort((a, b) => b.price - a.price);
    }
    return list;
  }, [effectiveProducts, selectedCategory, sortBy, searchQuery, wishlistOnly, wishlist]);

  const totalBagCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F0EC] text-zinc-900">
      <Navbar
        cartCount={totalBagCount}
        wishlistCount={wishlist.length}
        wishlistOnly={wishlistOnly}
        searchQuery={searchQuery}
        activeView={activeView}
        categories={effectiveCategories}
        onSearchChange={setSearchQuery}
        onOpenCart={() => setCartOpen(true)}
        onToggleWishlistOnly={() => setWishlistOnly((prev) => !prev)}
        onSelectCategory={(cat) => {
          setSelectedCategory(cat);
          setWishlistOnly(false);
        }}
        onOpenAuth={() => setAuthModalOpen(true)}
        onSwitchView={(view) => {
          setActiveView(view);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      <main className="flex-1">
        {activeView === 'admin' && userAccount?.role === 'admin' ? (
          <AdminPortal
            liveCategories={liveCategories}
            liveProducts={liveProducts}
            onBackToStore={() => setActiveView('store')}
          />
        ) : activeView === 'attendant' &&
          userAccount?.role === 'attendant' &&
          userAccount.attendantApproved ? (
          <AttendantPortal
            liveProducts={liveProducts}
            onBackToStore={() => setActiveView('store')}
          />
        ) : activeView === 'client' && userAccount ? (
          <ClientPortal onBackToStore={() => setActiveView('store')} />
        ) : (
          <section
            id="catalog"
            className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-14"
          >
            {/* Category Filter Bar + Sort & Count */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5 mb-7">
              <div className="flex items-center gap-1.5 flex-wrap">
                {categoryFilterButtons.map((cat) => {
                  const isSelected = selectedCategory === cat.id && !wishlistOnly;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setSelectedCategory(cat.id);
                        setWishlistOnly(false);
                      }}
                      className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        isSelected
                          ? 'bg-zinc-900 text-white'
                          : 'bg-white text-zinc-700 border border-zinc-200/80 hover:border-zinc-400'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}

                {wishlistOnly && (
                  <button
                    type="button"
                    onClick={() => setWishlistOnly(false)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#E86C1C] text-white whitespace-nowrap cursor-pointer"
                  >
                    <Heart className="w-3.5 h-3.5 fill-white" />
                    <span>Saved Only</span>
                    <X className="w-3.5 h-3.5 ml-0.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between md:justify-end gap-3">
                <span className="text-xs text-zinc-600 tabular-nums whitespace-nowrap">
                  {filteredProducts.length} {filteredProducts.length === 1 ? 'item' : 'items'}
                </span>

                <div className="relative inline-flex items-center">
                  <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400 absolute left-3 pointer-events-none" />
                  <select
                    aria-label="Sort products"
                    value={sortBy}
                    onChange={(e) =>
                      setSortBy(e.target.value as 'featured' | 'price-asc' | 'price-desc')
                    }
                    className="pl-8 pr-4 py-2 rounded-lg border border-zinc-200 bg-white text-xs font-medium text-zinc-700 focus:outline-none focus:border-zinc-900 cursor-pointer"
                  >
                    <option value="featured">Sort: Featured</option>
                    <option value="price-asc">Price: Low to High</option>
                    <option value="price-desc">Price: High to Low</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Shelf View (Default All Categories) vs Filtered 6-Column Grid */}
            {isShelfView ? (
              <div className="space-y-9">
                {effectiveCategories.map((sec) => {
                  const sectionProducts = effectiveProducts.filter(
                    (p) => p.categoryId === sec.id
                  );
                  if (sectionProducts.length === 0) return null;
                  return (
                    <CategoryShelf
                      key={sec.id}
                      title={sec.label}
                      products={sectionProducts}
                      wishlist={wishlist}
                      onSeeAll={() => handleSelectCategoryAndScroll(sec.id)}
                      onToggleWishlist={handleToggleWishlist}
                      onQuickView={(prod, variant) => {
                        setModalProduct(prod);
                        setModalVariant(variant);
                      }}
                      onQuickAdd={(prod, variant) =>
                        handleAddToCart(prod, variant, prod.sizes[1] || prod.sizes[0], 1)
                      }
                    />
                  );
                })}
              </div>
            ) : filteredProducts.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                {filteredProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    isWishlisted={wishlist.includes(product.id)}
                    onToggleWishlist={handleToggleWishlist}
                    onQuickView={(prod, variant) => {
                      setModalProduct(prod);
                      setModalVariant(variant);
                    }}
                    onQuickAdd={(prod, variant) =>
                      handleAddToCart(prod, variant, prod.sizes[1] || prod.sizes[0], 1)
                    }
                  />
                ))}
              </div>
            ) : (
              <div className="py-16 px-4 text-center rounded-2xl border border-zinc-200 bg-white">
                <Search className="w-8 h-8 text-zinc-400 mx-auto mb-3" />
                <h3 className="font-display font-semibold text-base text-zinc-900 mb-1">
                  No matching pieces found
                </h3>
                <p className="text-sm text-zinc-500 mb-5">
                  {wishlistOnly
                    ? 'You have not saved any items yet. Tap the heart icon on any piece to save it.'
                    : 'Try clearing your search or switching back to all categories.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('all');
                    setSearchQuery('');
                    setWishlistOnly(false);
                  }}
                  className="px-5 py-2.5 rounded-lg bg-zinc-900 hover:bg-[#E86C1C] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Reset Filters
                </button>
              </div>
            )}
          </section>
        )}
      </main>

      <TrustAndFooter
        categories={effectiveCategories}
        onSelectCategory={handleSelectCategoryAndScroll}
      />

      {/* Product Detail Modal */}
      <ProductModal
        product={modalProduct}
        initialVariant={modalVariant}
        onClose={() => setModalProduct(null)}
        onAddToCart={handleAddToCart}
      />

      {/* Slide-Over Cart & WhatsApp Checkout Drawer */}
      <CartDrawer
        isOpen={cartOpen}
        items={cart}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onClearCart={() => setCart([])}
        onOpenAuth={() => {
          setCartOpen(false);
          setAuthModalOpen(true);
        }}
      />

      {/* Google Auth Modal for Clients, Attendants & Shop Owner Admin */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccessPortal={handleAuthSuccess}
      />

      {/* Non-intrusive Feedback Toast */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-40 max-w-sm bg-zinc-900 text-white px-4 py-3 rounded-xl shadow-xl border border-zinc-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-xs font-medium">
            <CheckCircle2 className="w-4 h-4 text-[#25D366] shrink-0" />
            <span className="line-clamp-2">{toastMessage}</span>
          </div>
          {activeView === 'store' && toastMessage.startsWith('Added ') && (
            <button
              type="button"
              onClick={() => {
                setToastMessage(null);
                setCartOpen(true);
              }}
              className="text-xs font-bold text-[#FBBF24] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              View Bag
            </button>
          )}
        </div>
      )}
    </div>
  );
}
