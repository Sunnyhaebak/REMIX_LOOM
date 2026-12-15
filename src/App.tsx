import { useEffect, useState } from 'react';
import { PRODUCTS, PolicyKey, Product, ProductLine } from './data/products';
import {
  PixelBrandMark,
  PixelCrateIcon,
  PixelGlobeIcon,
  PixelInstagramIcon,
  PixelRulerIcon,
  PixelShieldIcon,
  PixelTwitterIcon,
} from './components/PixelCraftIcons';
import { Navbar, ActivePage } from './components/Navbar';
import { HomeShowcase } from './components/HomeShowcase';
import { ProductCard } from './components/ProductCard';
import { ProductDetailView } from './components/ProductDetailView';
import { CheckoutDrawer } from './components/CheckoutDrawer';
import { PolicyModal } from './components/PolicyModal';
import { ShippingCareView } from './components/ShippingCareView';
import {
  CatalogSkeletonScreen,
  ProductDetailSkeleton,
} from './components/SkeletonLoader';
import {
  AddressTag,
  CartItem,
  CheckoutStep,
  CurrencyCode,
  CustomerSession,
  OrderConfirmation,
  SEED_ORDERS,
  SEED_SAVED_ADDRESSES,
  SavedAddress,
  ShippingAddress,
  addToCart,
  getCartCount,
  updateCartQuantity,
  upsertSavedAddress,
} from './utils/storeLogic';

const ORDERS_STORAGE_KEY = 'loom_reed_orders_v1';
const CUSTOMER_STORAGE_KEY = 'loom_reed_customer_v1';
const ADDRESSES_STORAGE_KEY = 'mein_craftr_addresses_v1';

export default function App() {
  const [activePage, setActivePage] = useState<ActivePage>('home');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [lineFilter, setLineFilter] = useState<'all' | ProductLine>('all');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [cart, setCart] = useState<CartItem[]>([
    { productId: 'quiet-morning-canvas', quantity: 1 },
  ]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [checkoutStep, setCheckoutStep] = useState<CheckoutStep>('bag');
  const [activePolicy, setActivePolicy] = useState<PolicyKey | null>(null);
  const [isShopLoading, setIsShopLoading] = useState(false);
  const [isProductLoading, setIsProductLoading] = useState(false);

  const [orders, setOrders] = useState<OrderConfirmation[]>(() => {
    try {
      const saved = window.localStorage.getItem(ORDERS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as OrderConfirmation[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return SEED_ORDERS;
  });

  const [customer, setCustomer] = useState<CustomerSession | null>(() => {
    try {
      const saved = window.localStorage.getItem(CUSTOMER_STORAGE_KEY);
      if (saved) {
        return JSON.parse(saved) as CustomerSession;
      }
    } catch {
      // Ignore storage errors
    }
    return null;
  });

  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>(() => {
    try {
      const saved = window.localStorage.getItem(ADDRESSES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as SavedAddress[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return SEED_SAVED_ADDRESSES;
  });

  const [selectedAddressId, setSelectedAddressId] = useState<string>(
    () => SEED_SAVED_ADDRESSES[0].id
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(ADDRESSES_STORAGE_KEY, JSON.stringify(savedAddresses));
    } catch {
      // Ignore storage errors
    }
  }, [savedAddresses]);

  useEffect(() => {
    if (!savedAddresses.some((entry) => entry.id === selectedAddressId) && savedAddresses[0]) {
      setSelectedAddressId(savedAddresses[0].id);
    }
  }, [savedAddresses, selectedAddressId]);

  useEffect(() => {
    try {
      window.localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
    } catch {
      // Ignore storage errors
    }
  }, [orders]);

  useEffect(() => {
    try {
      if (customer) {
        window.localStorage.setItem(CUSTOMER_STORAGE_KEY, JSON.stringify(customer));
      } else {
        window.localStorage.removeItem(CUSTOMER_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [customer]);

  useEffect(() => {
    if (!isShopLoading) return;
    const timer = window.setTimeout(() => setIsShopLoading(false), 380);
    return () => window.clearTimeout(timer);
  }, [isShopLoading]);

  useEffect(() => {
    if (!isProductLoading) return;
    const timer = window.setTimeout(() => setIsProductLoading(false), 320);
    return () => window.clearTimeout(timer);
  }, [isProductLoading]);

  const cartCount = getCartCount(cart);

  const filteredProducts =
    lineFilter === 'all'
      ? PRODUCTS
      : PRODUCTS.filter((product) => product.line === lineFilter);

  const handleNavigate = (page: ActivePage, sectionId?: string) => {
    setActivePage(page);
    if (page === 'shop') {
      setIsShopLoading(true);
    }
    if (page !== 'product') {
      setSelectedProduct(null);
    }
    window.setTimeout(() => {
      if (sectionId) {
        const el = document.getElementById(sectionId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
          return;
        }
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 30);
  };

  const handleSelectProduct = (product: Product) => {
    setSelectedProduct(product);
    setActivePage('product');
    setIsProductLoading(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFilterChange = (nextFilter: 'all' | ProductLine) => {
    if (nextFilter === lineFilter) return;
    setLineFilter(nextFilter);
    setIsShopLoading(true);
  };

  const handleSaveAddress = (label: AddressTag, nextAddress: ShippingAddress) => {
    const result = upsertSavedAddress(savedAddresses, label, nextAddress);
    setSavedAddresses(result.list);
    setSelectedAddressId(result.selectedId);
  };

  const handleAddToBag = (product: Product, quantity = 1) => {
    setCart((prev) => addToCart(prev, product.id, quantity));
    setCheckoutStep('bag');
    setDrawerOpen(true);
  };

  const handleBuyNow = (product: Product, quantity = 1) => {
    setCart((prev) => addToCart(prev, product.id, quantity));
    setCheckoutStep(savedAddresses.length > 0 ? 'payment' : 'address');
    setDrawerOpen(true);
  };

  const handleUpdateQty = (productId: string, qty: number) => {
    setCart((prev) => updateCartQuantity(prev, productId, qty));
  };

  const handleOpenBag = () => {
    setCheckoutStep('bag');
    setDrawerOpen(true);
  };

  const handleOrderPlaced = (receipt: OrderConfirmation) => {
    setOrders((prev) => [receipt, ...prev]);
  };

  return (
    <div id="top" className="min-h-screen flex flex-col text-[#1D1D1F]">
      <Navbar
        activePage={activePage}
        cartCount={cartCount}
        onNavigate={handleNavigate}
        onOpenBag={handleOpenBag}
      />

      <main className="flex-1 relative">
        {/* Pixelated MEIN CRAFTR tote & craft-box mark positioned below the brand wordmark (no text, no background) */}
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 h-0 overflow-visible relative z-30 pointer-events-none select-none">
          <div className="pt-3 pl-0.5">
            <PixelBrandMark className="w-10 h-10 sm:w-11 sm:h-11 text-[#1D1D1F] opacity-90" />
          </div>
        </div>
        {activePage === 'product' && selectedProduct && (
          isProductLoading ? (
            <ProductDetailSkeleton />
          ) : (
            <ProductDetailView
              product={selectedProduct}
              currency={currency}
              onBack={() => handleNavigate('shop')}
              onAddToBag={handleAddToBag}
              onBuyNow={handleBuyNow}
            />
          )
        )}

        {activePage === 'shipping-care' && (
          <ShippingCareView
            customer={customer}
            orders={orders}
            onLogin={setCustomer}
            onLogout={() => setCustomer(null)}
            onOpenPolicy={setActivePolicy}
            onOpenBag={handleOpenBag}
            onShopAll={() => handleNavigate('shop')}
          />
        )}

        {activePage === 'shop' && (
          <section
            id="collection"
            className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-[72px] sm:pt-[76px] pb-12 sm:pb-14"
          >
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
              <div>
                <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#1D1D1F]">
                  Shop All Totes
                </h1>
                <p className="mt-2 text-[17px] text-[#57534E]">
                  {PRODUCTS.length} focused essentials across Heavyweight Canvas, Elevated Microsuede, and Pixel Edition.
                </p>
              </div>

              {/* Line Filter + Currency Switcher */}
              <div className="flex flex-wrap lg:flex-nowrap items-center gap-3 shrink-0">
                <div
                  role="group"
                  aria-label="Filter totes by material line"
                  className="inline-flex flex-wrap items-center gap-1.5 p-1 liquid-glass rounded-2xl"
                >
                  {[
                    { id: 'all' as const, label: `All Totes (${PRODUCTS.length})` },
                    { id: 'canvas' as const, label: 'Heavyweight Canvas (3)' },
                    { id: 'microsuede' as const, label: 'Microsuede (2)' },
                    { id: 'pixel' as const, label: 'Pixel Edition (2)' },
                  ].map((tab) => {
                    const active = lineFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => handleFilterChange(tab.id)}
                        aria-pressed={active}
                        className={`min-h-[44px] px-4 rounded-xl text-[15px] font-medium whitespace-nowrap transition-all cursor-pointer ${
                          active
                            ? 'liquid-glass-btn text-[#1D1D1F] font-semibold'
                            : 'text-[#57534E] hover:text-[#1D1D1F] hover:bg-white/30'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <div className="inline-flex items-center gap-2 liquid-glass rounded-2xl px-3.5 min-h-[52px]">
                  <label
                    htmlFor="store-currency"
                    className="text-[14px] font-medium text-[#57534E] whitespace-nowrap"
                  >
                    Currency
                  </label>
                  <select
                    id="store-currency"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                    className="bg-transparent text-[15px] font-semibold text-[#1D1D1F] py-2 focus:outline-none cursor-pointer"
                  >
                    <option value="USD">USD ($)</option>
                    <option value="INR">INR (₹)</option>
                    <option value="EUR">EUR (€)</option>
                  </select>
                </div>
              </div>
            </div>

            {isShopLoading ? (
              <CatalogSkeletonScreen />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
                {filteredProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    currency={currency}
                    onSelectProduct={handleSelectProduct}
                    onAddToBag={(p) => handleAddToBag(p, 1)}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {activePage === 'home' && (
          <>
            {/* Airy Swipeable Product Showcase (no price tags, no clutter) */}
            <HomeShowcase
              products={PRODUCTS}
              onSelectProduct={handleSelectProduct}
            />

            {/* Honest Materials, Clear Sizing & Flat Packaging */}
            <section
              id="materials"
              className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 border-t border-[#1D1D1F]/[0.06]"
            >
              <div className="max-w-xl mb-10">
                <h2 className="font-display text-2xl sm:text-3xl font-medium text-[#1D1D1F] tracking-[-0.025em]">
                  Honest Materials, Clear Sizing &amp; Flat Packaging
                </h2>
                <p className="mt-2.5 text-[15px] sm:text-[16px] text-[#6E6E73] leading-relaxed">
                  Unbranded silhouettes crafted for daily work, groceries, and weekend travel.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                <div className="liquid-glass-card rounded-3xl p-6">
                  <PixelRulerIcon className="w-5 h-5 text-[#1D1D1F] mb-4" />
                  <h3 className="font-display text-[17px] font-medium text-[#1D1D1F]">
                    14–16 oz Structured Canvas
                  </h3>
                  <p className="mt-2 text-[14.5px] text-[#6E6E73] leading-relaxed">
                    Holds laptops and groceries upright without sagging. 36–38 cm wide with a hanging zip pocket.
                  </p>
                </div>

                <div className="liquid-glass-card rounded-3xl p-6">
                  <PixelShieldIcon className="w-5 h-5 text-[#1D1D1F] mb-4" />
                  <h3 className="font-display text-[17px] font-medium text-[#1D1D1F]">
                    Water-Resistant Microsuede
                  </h3>
                  <p className="mt-2 text-[14.5px] text-[#6E6E73] leading-relaxed">
                    Velvety Warm Sand and Stone Grey finish that repels light rain and wipes clean effortlessly.
                  </p>
                </div>

                <div className="liquid-glass-card rounded-3xl p-6">
                  <PixelCrateIcon className="w-5 h-5 text-[#1D1D1F] mb-4" />
                  <h3 className="font-display text-[17px] font-medium text-[#1D1D1F]">
                    Flat Recyclable Mailers
                  </h3>
                  <p className="mt-2 text-[14.5px] text-[#6E6E73] leading-relaxed">
                    Ships flat in plastic-free recyclable boxes with an archival care card inside every parcel.
                  </p>
                </div>

                <div className="liquid-glass-card rounded-3xl p-6">
                  <PixelGlobeIcon className="w-5 h-5 text-[#1D1D1F] mb-4" />
                  <h3 className="font-display text-[17px] font-medium text-[#1D1D1F]">
                    Prepaid Global Checkout
                  </h3>
                  <p className="mt-2 text-[14.5px] text-[#6E6E73] leading-relaxed">
                    Pay securely with the payment methods and currencies available to your location through Razorpay Checkout.
                  </p>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      {/* Footer with Required Legal & Policy Links */}
      <footer className="liquid-glass border-t border-white/65 mt-8">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <p className="font-display text-xl font-semibold tracking-[-0.02em] text-[#1D1D1F]">
              MEIN <span className="font-pixel">CRAFTR</span>
            </p>
            <p className="mt-1 text-[14px] text-[#6E6E73]">
              100% Prepaid · Insured Tracked Shipping · 7-Day Easy Returns
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[13.5px] font-medium text-[#1D1D1F]">
            <button
              type="button"
              onClick={() => setActivePolicy('shipping')}
              className="min-h-[44px] px-3.5 rounded-full solid-surface-btn whitespace-nowrap cursor-pointer"
            >
              Shipping Policy
            </button>
            <button
              type="button"
              onClick={() => setActivePolicy('returns')}
              className="min-h-[44px] px-3.5 rounded-full solid-surface-btn whitespace-nowrap cursor-pointer"
            >
              Return &amp; Refund Policy
            </button>
            <button
              type="button"
              onClick={() => setActivePolicy('privacy')}
              className="min-h-[44px] px-3.5 rounded-full solid-surface-btn whitespace-nowrap cursor-pointer"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => setActivePolicy('terms')}
              className="min-h-[44px] px-3.5 rounded-full solid-surface-btn whitespace-nowrap cursor-pointer"
            >
              Terms of Service
            </button>
            <a
              href="https://instagram.com/meincraftr"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="MEIN CRAFTR on Instagram"
              className="min-h-[44px] px-3.5 rounded-full solid-surface-btn whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer"
            >
              <PixelInstagramIcon className="w-4 h-4 shrink-0" />
              <span>Instagram</span>
            </a>
            <a
              href="https://x.com/meincraftr"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="MEIN CRAFTR on Twitter"
              className="min-h-[44px] px-3.5 rounded-full solid-surface-btn whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer"
            >
              <PixelTwitterIcon className="w-4 h-4 shrink-0" />
              <span>Twitter</span>
            </a>
          </div>
        </div>
      </footer>

      <CheckoutDrawer
        open={drawerOpen}
        step={checkoutStep}
        cart={cart}
        currency={currency}
        savedAddresses={savedAddresses}
        selectedAddressId={selectedAddressId}
        onSelectAddress={setSelectedAddressId}
        onSaveAddress={handleSaveAddress}
        onChangeCurrency={setCurrency}
        onStepChange={setCheckoutStep}
        onUpdateQty={handleUpdateQty}
        onClearCart={() => setCart([])}
        onOrderPlaced={handleOrderPlaced}
        onClose={() => setDrawerOpen(false)}
      />

      <PolicyModal policyKey={activePolicy} onClose={() => setActivePolicy(null)} />
    </div>
  );
}
