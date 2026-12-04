import { useCallback, useEffect, useState } from 'react';
import { TopBar, type ActiveRoute } from './components/TopBar.tsx';
import { StorefrontView } from './components/StorefrontView.tsx';
import { OrdersView } from './components/OrdersView.tsx';
import { VendorPortalView } from './components/VendorPortalView.tsx';
import { AdminPortalView } from './components/AdminPortalView.tsx';
import { ApiDocsView } from './components/ApiDocsView.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { ProductDetailModal } from './components/ProductDetailModal.tsx';
import { apiRequest, setUnauthorizedHandler } from './lib/api.ts';
import type { CartItem, Product, User } from './types.ts';

export default function App() {
  const [activeRoute, setActiveRoute] = useState<ActiveRoute>('catalog');

  // Auth state held strictly in React memory (no localStorage/sessionStorage tokens)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  // Catalog state
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [sort, setSort] = useState('featured');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  // Shopping Bag state
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);

  useEffect(() => {
    setUnauthorizedHandler((msg) => {
      setToken(null);
      setUser(null);
      setSessionNotice(`${msg} Please sign in again to continue.`);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const loadProducts = useCallback(async () => {
    setLoadingProducts(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (category !== 'All') params.set('category', category);
      if (sort) params.set('sort', sort);
      const data = await apiRequest<Product[]>(`/api/products?${params.toString()}`);
      setProducts(data);
    } catch {
      setProducts([]);
    } finally {
      setLoadingProducts(false);
    }
  }, [search, category, sort]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  function handleAddToCart(product: Product, quantity = 1) {
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        const nextQty = Math.min(product.stock, existing.quantity + quantity);
        return prev.map((item) =>
          item.product.id === product.id ? { ...item, product, quantity: nextQty } : item
        );
      }
      return [...prev, { product, quantity: Math.min(product.stock, quantity) }];
    });
    setCartOpen(true);
  }

  function handleUpdateQty(productId: string, qty: number) {
    if (qty <= 0) {
      setCart((prev) => prev.filter((item) => item.product.id !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((item) => (item.product.id === productId ? { ...item, quantity: qty } : item))
    );
  }

  function handleRemoveItem(productId: string) {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  }

  function handleAuthSuccess(newToken: string, loggedInUser: User) {
    setToken(newToken);
    setUser(loggedInUser);
    setSessionNotice(null);
  }

  function handleSignOut() {
    setToken(null);
    setUser(null);
    setSessionNotice(null);
  }

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      <TopBar
        activeRoute={activeRoute}
        onNavigate={setActiveRoute}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
      />

      {/* Contextual Workspace Session Strip (kept outside TopBar to preserve strict 3-zone Top Bar Contract) */}
      <div className="border-b border-slate-200 bg-white">
        <div className="max-w-[1200px] mx-auto px-6 py-2.5 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2 text-slate-600">
            {user ? (
              <>
                <span className="font-medium text-slate-900">{user.fullName}</span>
                <span aria-hidden="true">·</span>
                <span className="capitalize">{user.role}</span>
                {user.storeName && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{user.storeName}</span>
                  </>
                )}
              </>
            ) : (
              <span>Browsing as Guest · Sign in for orders, vendor tools, or administration</span>
            )}
          </div>

          <div className="flex items-center gap-4">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap cursor-pointer"
                >
                  Switch Account
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="font-medium text-[#1D4ED8] hover:underline whitespace-nowrap cursor-pointer"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="font-semibold text-[#1D4ED8] hover:underline whitespace-nowrap cursor-pointer"
              >
                Sign In / Register
              </button>
            )}
          </div>
        </div>
      </div>

      <main className="flex-1 max-w-[1200px] w-full mx-auto px-6 py-10">
        {sessionNotice && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs bg-amber-50 border border-amber-200 text-amber-900 rounded-md">
            <span>{sessionNotice}</span>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setSessionNotice(null)}
                className="text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}
        {activeRoute === 'catalog' && (
          <StorefrontView
            products={products}
            loading={loadingProducts}
            search={search}
            onSearchChange={setSearch}
            category={category}
            onCategoryChange={setCategory}
            sort={sort}
            onSortChange={setSort}
            onSelectProduct={setSelectedProduct}
            onAddToCart={(p) => handleAddToCart(p, 1)}
            onOpenVendor={() => setActiveRoute('vendor')}
          />
        )}

        {activeRoute === 'orders' && (
          <OrdersView
            user={user}
            token={token}
            onRequestSignIn={() => setAuthModalOpen(true)}
            onUserUpdated={setUser}
            onOrderMutated={() => void loadProducts()}
          />
        )}

        {activeRoute === 'vendor' && (
          <VendorPortalView
            user={user}
            token={token}
            onRequestSignIn={() => setAuthModalOpen(true)}
            onCatalogChanged={() => void loadProducts()}
          />
        )}

        {activeRoute === 'admin' && (
          <AdminPortalView
            user={user}
            token={token}
            onAdminAuthenticated={handleAuthSuccess}
            onCatalogChanged={() => void loadProducts()}
          />
        )}

        {activeRoute === 'api-docs' && <ApiDocsView />}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-[1200px] mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <span>Kanso Market · Architectural Objects &amp; Studio Hardware</span>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveRoute('catalog')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Catalog
            </button>
            <button
              type="button"
              onClick={() => setActiveRoute('vendor')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Vendor Studio
            </button>
            <button
              type="button"
              onClick={() => setActiveRoute('api-docs')}
              className="hover:text-slate-900 cursor-pointer"
            >
              API Documentation
            </button>
          </div>
        </div>
      </footer>

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={handleAuthSuccess}
      />

      <CartDrawer
        open={cartOpen}
        items={cart}
        user={user}
        token={token}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onClearCart={() => setCart([])}
        onOrderPlaced={() => void loadProducts()}
        onRequestSignIn={() => {
          setCartOpen(false);
          setAuthModalOpen(true);
        }}
      />

      <ProductDetailModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={handleAddToCart}
      />
    </div>
  );
}
