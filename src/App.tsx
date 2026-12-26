import { useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { Mail, MessageCircle, Phone } from 'lucide-react';
import { PRODUCTS, PolicyKey, Product } from './data/products';
import { STORE_CONTACT } from './data/storeContact';
import {
  PixelBrandMark,
  PixelInstagramIcon,
  PixelJacketMark,
  PixelPantsMark,
  PixelRulerIcon,
  PixelShoeMark,
  PixelTeeMark,
  PixelToteMark,
  PixelTwitterIcon,
} from './components/PixelCraftIcons';
import { Navbar, ActivePage } from './components/Navbar';
import { HomeShowcase } from './components/HomeShowcase';
import { ProductCard } from './components/ProductCard';
import { ProductDetailView } from './components/ProductDetailView';
import { ComingSoonCollectionCard } from './components/ComingSoonCollectionCard';
import { AdminView } from './features/admin/AdminView';
import { CheckoutDrawer } from './components/CheckoutDrawer';
import { PolicyModal } from './components/PolicyModal';
import { ShippingCareView } from './components/ShippingCareView';
import { loadCustomerData, saveCustomerAddress } from './utils/customerRepository.js';
import { fetchStoreCatalog } from './utils/catalogRepository.js';
import { isSupabaseConfigured, supabase } from './utils/supabaseClient.js';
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
  ProductFilter,
  SavedAddress,
  ShippingAddress,
  addToCart,
  filterCatalogProducts,
  getCartCount,
  updateCartQuantity,
  upsertSavedAddress,
} from './utils/storeLogic';

const HOME_CATEGORY_RAIL: Array<{
  filter: Exclude<ProductFilter, 'all'>;
  label: string;
  Icon: typeof PixelToteMark;
}> = [
  { filter: 'pants', label: 'Pants', Icon: PixelPantsMark },
  { filter: 'shirts', label: 'Shirts', Icon: PixelTeeMark },
  { filter: 'jackets', label: 'Jackets', Icon: PixelJacketMark },
  { filter: 'totes', label: 'Totes', Icon: PixelToteMark },
  { filter: 'shoes', label: 'Shoes', Icon: PixelShoeMark },
];

const COMING_SOON_COLLECTIONS: Array<{
  filter: Exclude<ProductFilter, 'all' | 'pants'>;
  title: string;
  description: string;
  images?: Array<{ src: string; alt: string }>;
  Icon: typeof PixelToteMark;
}> = [
  {
    filter: 'shirts',
    title: 'Shirts',
    description: 'The first shirt collection is being prepared.',
    Icon: PixelTeeMark,
  },
  {
    filter: 'jackets',
    title: 'Jackets',
    description: 'A one-of-a-kind distressed denim jacket is in the works.',
    images: [
      {
        src: '/src/assets/images/distressed_denim_jacket_front_cutout.png',
        alt: 'Distressed denim jacket front view',
      },
      {
        src: '/src/assets/images/distressed_denim_jacket_back_cutout.png',
        alt: 'Distressed denim jacket back view',
      },
      {
        src: '/src/assets/images/distressed_denim_jacket_detail_cutout.png',
        alt: 'Distressed denim jacket detail view',
      },
    ],
    Icon: PixelJacketMark,
  },
  {
    filter: 'totes',
    title: 'Totes',
    description: 'Our canvas and microsuede tote collections will return soon.',
    images: [
      {
        src: '/src/assets/images/tote_morning_isolated_1796420260282_cutout.png',
        alt: 'Quiet Morning canvas tote',
      },
      {
        src: '/src/assets/images/tote_market_isolated_1796420260433_cutout.png',
        alt: 'Sunday Market canvas tote',
      },
      {
        src: '/src/assets/images/tote_sand_isolated_1796420261903_cutout.png',
        alt: 'Warm Sand microsuede tote',
      },
    ],
    Icon: PixelToteMark,
  },
  {
    filter: 'shoes',
    title: 'Shoes',
    description: 'Footwear is planned for a future collection.',
    Icon: PixelShoeMark,
  },
];

const CART_STORAGE_KEY = 'mein-craftr-cart';

function readInitialAuthReturn() {
  const hashParams = new URLSearchParams(window.location.hash.slice(1));
  const searchParams = new URLSearchParams(window.location.search);
  const type = hashParams.get('type') ?? searchParams.get('type');
  const errorDescription =
    hashParams.get('error_description') ?? searchParams.get('error_description') ?? '';
  const isAdminSetup = type === 'recovery' || type === 'invite';
  return {
    type,
    isAdminSetup,
    errorDescription: errorDescription.replace(/\+/g, ' '),
    isAdminRoute:
      window.location.pathname === '/admin' ||
      isAdminSetup ||
      (Boolean(errorDescription) && window.location.pathname === '/admin'),
  };
}

const INITIAL_AUTH_RETURN = readInitialAuthReturn();

function readSavedCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CartItem =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as CartItem).productId === 'string' &&
        typeof (item as CartItem).quantity === 'number' &&
        Number.isInteger((item as CartItem).quantity) &&
        (item as CartItem).quantity >= 1 &&
        ((item as CartItem).size === undefined || typeof (item as CartItem).size === 'string')
    );
  } catch {
    return [];
  }
}

export default function App() {
  const [catalog, setCatalog] = useState<Product[]>(PRODUCTS);
  const [activePage, setActivePage] = useState<ActivePage>(() =>
    INITIAL_AUTH_RETURN.isAdminRoute ? 'admin' : 'home'
  );
  const activePageRef = useRef(activePage);
  activePageRef.current = activePage;
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [lineFilter, setLineFilter] = useState<ProductFilter>('all');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [cart, setCart] = useState<CartItem[]>(readSavedCart);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [checkoutStep, setCheckoutStep] = useState<CheckoutStep>('bag');
  const [activePolicy, setActivePolicy] = useState<PolicyKey | null>(null);
  const [accountEmailPrefill, setAccountEmailPrefill] = useState('');
  const [showChatbotNotice, setShowChatbotNotice] = useState(false);
  const [isShopLoading, setIsShopLoading] = useState(false);
  const [isProductLoading, setIsProductLoading] = useState(false);

  const [orders, setOrders] = useState<OrderConfirmation[]>([]);
  const [customer, setCustomer] = useState<CustomerSession | null>(null);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoadingAccountData, setIsLoadingAccountData] = useState(Boolean(supabase));
  const [accountError, setAccountError] = useState('');

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota / privacy mode errors.
    }
  }, [cart]);

  useEffect(() => {
    if (window.location.pathname !== '/admin' && INITIAL_AUTH_RETURN.isAdminSetup) {
      window.history.replaceState({}, '', `/admin${window.location.hash}`);
    }
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    void fetchStoreCatalog()
      .then((items) => {
        if (!active || items.length === 0) return;
        setCatalog(items);
        setSelectedProduct((current) =>
          current ? items.find((item) => item.id === current.id) ?? current : null
        );
      })
      .catch(() => {
        // Keep local fallback catalog when Supabase catalog is unavailable.
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!savedAddresses.some((entry) => entry.id === selectedAddressId) && savedAddresses[0]) {
      setSelectedAddressId(savedAddresses[0].id);
    }
  }, [savedAddresses, selectedAddressId]);

  useEffect(() => {
    if (!supabase) {
      setIsLoadingAccountData(false);
      return;
    }

    let active = true;
    let sessionLoadId = 0;
    const loadSessionData = async (session: Session | null) => {
      if (!active) return;
      const currentLoadId = ++sessionLoadId;
      const isCurrentLoad = () => active && sessionLoadId === currentLoadId;
      if (!session) {
        setCustomer(null);
        setAccessToken(null);
        setOrders([]);
        setSavedAddresses([]);
        setSelectedAddressId('');
        setAccountError('');
        setIsLoadingAccountData(false);
        return;
      }

      setIsLoadingAccountData(true);
      setAccessToken(session.access_token);
      try {
        const data = await loadCustomerData(session);
        if (!isCurrentLoad()) return;
        setCustomer(data.customer);
        setOrders(data.orders);
        setSavedAddresses(data.addresses);
        setSelectedAddressId(data.addresses[0]?.id ?? '');
        setAccountError('');
      } catch (error) {
        if (!isCurrentLoad()) return;
        const email = session.user.email ?? '';
        const metadataName = session.user.user_metadata.full_name;
        setCustomer({
          id: session.user.id,
          email,
          name: typeof metadataName === 'string' ? metadataName : email,
        });
        setOrders([]);
        setSavedAddresses([]);
        setAccountError(
          error instanceof Error ? error.message : 'Could not load your account data.'
        );
      } finally {
        if (isCurrentLoad()) setIsLoadingAccountData(false);
      }
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setActivePage('admin');
        if (window.location.pathname !== '/admin') {
          window.history.replaceState({}, '', `/admin${window.location.hash}`);
        }
      } else if (
        event === 'SIGNED_IN' &&
        activePageRef.current !== 'admin' &&
        !INITIAL_AUTH_RETURN.isAdminSetup
      ) {
        setActivePage('shipping-care');
        window.setTimeout(() => {
          document.getElementById('shipping-care')?.scrollIntoView({ behavior: 'smooth' });
        }, 100);
      }
      window.setTimeout(() => {
        void loadSessionData(session);
      }, 0);
    });

    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        setAccountError(`Could not restore your sign-in: ${error.message}`);
        setIsLoadingAccountData(false);
        return;
      }
      void loadSessionData(data.session);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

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

  const filteredProducts = filterCatalogProducts(catalog, lineFilter);
  const availableProducts = filterCatalogProducts(catalog, 'all');
  const pantsCount = filterCatalogProducts(catalog, 'pants').length;
  const shirtsCount = filterCatalogProducts(catalog, 'shirts').length;
  const jacketsCount = filterCatalogProducts(catalog, 'jackets').length;
  const comingSoonCategories = [
    ...(shirtsCount === 0 ? ['shirts'] : []),
    ...(jacketsCount === 0 ? ['jackets'] : []),
    'totes',
    'shoes',
  ];

  const shopMeta: Record<ProductFilter, { title: string; subtitle: string }> = {
    all: {
      title: 'Shop All',
      subtitle: `${availableProducts.length} ${availableProducts.length === 1 ? 'style' : 'styles'} available now. ${comingSoonCategories.join(', ')} coming soon.`,
    },
    pants: {
      title: 'Pants',
      subtitle: `${pantsCount} relaxed wide-leg ${pantsCount === 1 ? 'style' : 'styles'} crafted from breathable linen-cotton.`,
    },
    shirts: {
      title: 'Shirts',
      subtitle: shirtsCount
        ? `${shirtsCount} shirt ${shirtsCount === 1 ? 'style' : 'styles'} available now.`
        : 'The first shirt collection is being prepared.',
    },
    jackets: {
      title: 'Jackets',
      subtitle: `${jacketsCount} cotton denim ${jacketsCount === 1 ? 'style' : 'styles'} available now.`,
    },
    totes: {
      title: 'Totes',
      subtitle: 'Canvas and microsuede totes are coming soon.',
    },
    shoes: {
      title: 'Shoes',
      subtitle: 'Footwear is planned for a future collection.',
    },
  };
  const currentShopMeta = shopMeta[lineFilter];
  const upcomingCollections = (lineFilter === 'all'
    ? COMING_SOON_COLLECTIONS
    : filteredProducts.length === 0
      ? COMING_SOON_COLLECTIONS.filter((collection) => collection.filter === lineFilter)
      : []
  ).filter((collection) => {
    if (collection.filter === 'jackets') return jacketsCount === 0;
    if (collection.filter === 'shirts') return shirtsCount === 0;
    return true;
  });
  const categoryTabs: Array<{ id: ProductFilter; label: string }> = [
    { id: 'all', label: `Available Now (${availableProducts.length})` },
    { id: 'pants', label: `Pants (${pantsCount})` },
    { id: 'shirts', label: shirtsCount ? `Shirts (${shirtsCount})` : 'Shirts (Coming Soon)' },
    { id: 'jackets', label: jacketsCount ? `Jackets (${jacketsCount})` : 'Jackets (Coming Soon)' },
    { id: 'totes', label: 'Totes (Coming Soon)' },
    { id: 'shoes', label: 'Shoes (Coming Soon)' },
  ];

  const handleNavigate = (page: ActivePage, sectionId?: string) => {
    if (page === 'admin') {
      window.history.pushState({}, '', '/admin');
    } else if (window.location.pathname === '/admin') {
      window.history.pushState({}, '', '/');
    }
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

  const handleFilterChange = (nextFilter: ProductFilter) => {
    if (nextFilter === lineFilter) return;
    setLineFilter(nextFilter);
    setIsShopLoading(true);
  };

  const handleOpenCategory = (nextFilter: Exclude<ProductFilter, 'all'>) => {
    setLineFilter(nextFilter);
    setSelectedProduct(null);
    setActivePage('shop');
    setIsShopLoading(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveAddress = async (label: AddressTag, nextAddress: ShippingAddress) => {
    const result = upsertSavedAddress(savedAddresses, label, nextAddress);
    if (!customer || !supabase) {
      setSavedAddresses(result.list);
      setSelectedAddressId(result.selectedId);
      return;
    }

    try {
      const savedAddress = await saveCustomerAddress(customer.id, label, nextAddress);
      setSavedAddresses((current) => [
        ...current.filter((entry) => entry.label !== label),
        savedAddress,
      ]);
      setSelectedAddressId(savedAddress.id);
      setAccountError('');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not save your address.';
      setAccountError(message);
      throw error;
    }
  };

  const handleSignInWithPassword = async (email: string, password: string) => {
    if (!supabase) {
      throw new Error('Customer sign-in is not configured. Please contact the store owner.');
    }
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw new Error(error.message);
  };

  const handleSignUpWithPassword = async (
    email: string,
    password: string,
    name: string
  ): Promise<{ needsEmailConfirmation: boolean }> => {
    if (!supabase) {
      throw new Error('Customer sign-in is not configured. Please contact the store owner.');
    }
    const trimmedName = name.trim();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: trimmedName ? { data: { full_name: trimmedName } } : undefined,
    });
    if (error) throw new Error(error.message);
    return { needsEmailConfirmation: !data.session };
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) setAccountError(`Could not sign out: ${error.message}`);
  };

  const handleAddToBag = (product: Product, quantity = 1, size?: string) => {
    setCart((prev) => addToCart(prev, product.id, quantity, size));
    setCheckoutStep('bag');
    setDrawerOpen(true);
  };

  const handleBuyNow = (product: Product, quantity = 1, size?: string) => {
    setCart((prev) => addToCart(prev, product.id, quantity, size));
    setCheckoutStep(!accessToken ? 'bag' : savedAddresses.length > 0 ? 'payment' : 'address');
    setDrawerOpen(true);
  };

  const handleUpdateQty = (productId: string, qty: number, size?: string) => {
    setCart((prev) => updateCartQuantity(prev, productId, qty, size));
  };

  const handleOpenBag = () => {
    setCheckoutStep('bag');
    setDrawerOpen(true);
  };

  const handleOpenAccountFromOrder = (email: string) => {
    if (email) setAccountEmailPrefill(email);
    setDrawerOpen(false);
    handleNavigate('shipping-care');
  };

  const handleOrderPlaced = (receipt: OrderConfirmation) => {
    setOrders((prev) => [receipt, ...prev]);
  };

  return (
    <div id="top" className="min-h-screen flex flex-col text-[#1D1D1F]">
      <Navbar
        activePage={activePage}
        cartCount={cartCount}
        isSignedIn={Boolean(customer)}
        onNavigate={handleNavigate}
        onOpenBag={handleOpenBag}
      />

      <main className="flex-1 relative">
        {/* Left-side pixel mark on sub-pages, or clickable category rail on Home */}
        {activePage === 'home' ? (
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 sm:h-0 sm:overflow-visible relative z-30">
            <nav
              aria-label="Shop categories"
              className="pt-3 pl-0.5 flex flex-row sm:flex-col items-center sm:items-start justify-center sm:justify-start gap-2.5 sm:gap-2"
            >
              {HOME_CATEGORY_RAIL.map(({ filter, label, Icon }) => (
                <button
                  key={filter}
                  type="button"
                  onClick={() => handleOpenCategory(filter)}
                  aria-label={`Shop ${label}`}
                  title={label}
                  className="group relative flex items-center gap-2 p-1 rounded-xl text-[#1D1D1F]/90 hover:text-[#1D1D1F] hover:bg-white/45 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D1D1F]"
                >
                  <Icon className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 transition-transform duration-150 group-hover:scale-105" />
                  <span
                    aria-hidden="true"
                    className="hidden sm:inline-block pointer-events-none opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 group-focus-visible:opacity-100 group-focus-visible:translate-x-0 transition-all duration-150 px-2.5 py-1 rounded-full solid-surface-btn text-[12.5px] font-medium text-[#1D1D1F] whitespace-nowrap"
                  >
                    {label}
                  </span>
                </button>
              ))}
            </nav>
          </div>
        ) : (
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 h-0 overflow-visible relative z-30 pointer-events-none select-none">
            <div className="pt-3 pl-0.5">
              <PixelBrandMark className="w-10 h-10 sm:w-11 sm:h-11 text-[#1D1D1F] opacity-90" />
            </div>
          </div>
        )}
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
            initialEmail={accountEmailPrefill}
            orders={orders}
            isSupabaseConfigured={isSupabaseConfigured}
            isLoadingAccountData={isLoadingAccountData}
            accountError={accountError}
            onSignIn={handleSignInWithPassword}
            onSignUp={handleSignUpWithPassword}
            onLogout={handleSignOut}
            onOpenPolicy={setActivePolicy}
            onOpenBag={handleOpenBag}
            onShopAll={() => handleNavigate('shop')}
          />
        )}

        {activePage === 'admin' && (
          <AdminView
            supabaseClient={supabase}
            initialSetupMode={INITIAL_AUTH_RETURN.isAdminSetup}
            initialAuthError={INITIAL_AUTH_RETURN.errorDescription}
            onBack={() => handleNavigate('home')}
            onCatalogChanged={async () => {
              const items = await fetchStoreCatalog();
              setCatalog(items);
              return items;
            }}
          />
        )}

        {activePage === 'shop' && (
          <section
            id="collection"
            className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-[72px] sm:pt-[76px] pb-12 sm:pb-14"
          >
            <div className="grid grid-cols-1 gap-6 mb-8">
              <div className="min-w-0">
                <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#1D1D1F]">
                  {currentShopMeta.title}
                </h1>
                <p className="mt-2 text-[17px] text-[#57534E]">
                  {currentShopMeta.subtitle}
                </p>
              </div>

              {/* Category Filter + Currency Switcher */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div
                  role="group"
                  aria-label="Filter collection by category"
                  className="inline-flex max-w-full flex-wrap items-center gap-1.5 p-1 liquid-glass rounded-2xl"
                >
                  {categoryTabs.map((tab) => {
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
              <>
                {filteredProducts.length > 0 && (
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

                {upcomingCollections.length > 0 && (
                  <section className={filteredProducts.length > 0 ? 'mt-14' : ''}>
                    <h2 className="mb-6 font-display text-2xl sm:text-3xl font-medium text-[#1D1D1F]">
                      {lineFilter === 'all'
                        ? 'Coming Soon'
                        : `${currentShopMeta.title} — Coming Soon`}
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
                      {upcomingCollections.map((collection) => (
                        <ComingSoonCollectionCard
                          key={collection.filter}
                          title={collection.title}
                          description={collection.description}
                          images={collection.images}
                          icon={collection.Icon}
                        />
                      ))}
                    </div>
                  </section>
                )}
              </>
            )}
          </section>
        )}

        {activePage === 'home' && (
          <>
            {/* Airy Swipeable Product Showcase (no price tags, no clutter) */}
            <HomeShowcase
              products={availableProducts}
              onSelectProduct={handleSelectProduct}
            />

            {/* Available apparel and upcoming collections */}
            <section
              id="materials"
              className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 border-t border-[#1D1D1F]/[0.06]"
            >
              <div className="max-w-xl mb-10">
                <h2 className="font-display text-2xl sm:text-3xl font-medium text-[#1D1D1F] tracking-[-0.025em]">
                  The First Clothing Drop
                </h2>
                <p className="mt-2.5 text-[15px] sm:text-[16px] text-[#6E6E73] leading-relaxed">
                  Shop the trousers and denim now. More shirts and accessories are in development.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                <div className="liquid-glass-card rounded-3xl p-6">
                  <PixelPantsMark className="w-7 h-7 text-[#1D1D1F] mb-4" />
                  <h3 className="font-display text-[17px] font-medium text-[#1D1D1F]">
                    The Wrap Trousers
                  </h3>
                  <p className="mt-2 text-[14.5px] text-[#6E6E73] leading-relaxed">
                    Relaxed wide-leg linen-cotton with an adjustable wrap waist.
                  </p>
                </div>

                <div className="liquid-glass-card rounded-3xl p-6">
                  <PixelRulerIcon className="w-5 h-5 text-[#1D1D1F] mb-4" />
                  <h3 className="font-display text-[17px] font-medium text-[#1D1D1F]">
                    Adjustable Fit
                  </h3>
                  <p className="mt-2 text-[14.5px] text-[#6E6E73] leading-relaxed">
                    The trousers are designed for a flexible 30–36 waist.
                  </p>
                </div>

                <div className="liquid-glass-card rounded-3xl p-6">
                  <PixelJacketMark className="w-7 h-7 text-[#1D1D1F] mb-4" />
                  <h3 className="font-display text-[17px] font-medium text-[#1D1D1F]">
                    Jackets Available Now
                  </h3>
                  <p className="mt-2 text-[14.5px] text-[#6E6E73] leading-relaxed">
                    Shop the cotton denim jacket in Shop All.
                  </p>
                </div>

                <div className="liquid-glass-card rounded-3xl p-6">
                  <PixelBrandMark className="w-7 h-7 text-[#1D1D1F] mb-4" />
                  <h3 className="font-display text-[17px] font-medium text-[#1D1D1F]">
                    Totes &amp; Shoes Coming Soon
                  </h3>
                  <p className="mt-2 text-[14.5px] text-[#6E6E73] leading-relaxed">
                    More everyday accessories and footwear are on the way.
                  </p>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      {/* Footer with Legal, Social, and Contact Links */}
      <footer className="liquid-glass border-t border-white/65 mt-8">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-7">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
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

          <section
            aria-label="Contact us"
            className="grid grid-cols-1 gap-3 rounded-2xl border border-white/70 bg-white/20 p-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            <div className="sm:col-span-2 lg:col-span-1">
              <h2 className="font-display text-lg font-semibold text-[#1D1D1F]">Contact us</h2>
              <p className="text-sm text-[#57534E]">We’re happy to help with your order.</p>
            </div>
            <a
              href={`mailto:${STORE_CONTACT.email}`}
              className="min-h-11 inline-flex items-center gap-2 text-sm font-medium text-[#1D1D1F] underline underline-offset-4"
            >
              <Mail className="h-4 w-4" aria-hidden="true" />
              {STORE_CONTACT.email}
            </a>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-medium">
              <a
                href={`tel:${STORE_CONTACT.phoneNumber}`}
                className="inline-flex items-center gap-2 text-[#1D1D1F] underline underline-offset-4"
              >
                <Phone className="h-4 w-4" aria-hidden="true" />
                Call {STORE_CONTACT.phoneDisplay}
              </a>
              <a
                href={`https://wa.me/${STORE_CONTACT.whatsappNumber}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#1D1D1F] underline underline-offset-4"
              >
                WhatsApp
              </a>
            </div>
            <div>
              <button
                type="button"
                onClick={() => setShowChatbotNotice((visible) => !visible)}
                aria-expanded={showChatbotNotice}
                className="min-h-11 inline-flex items-center gap-2 rounded-full solid-surface-btn px-4 text-sm font-semibold text-[#1D1D1F]"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                Chat with us
              </button>
              {showChatbotNotice && (
                <p role="status" className="mt-1 text-xs text-[#57534E]">
                  Chatbot coming soon. Email or call us for help today.
                </p>
              )}
            </div>
          </section>
        </div>
      </footer>

      <CheckoutDrawer
        open={drawerOpen}
        step={checkoutStep}
        cart={cart}
        catalog={catalog}
        currency={currency}
        savedAddresses={savedAddresses}
        selectedAddressId={selectedAddressId}
        accessToken={accessToken}
        customerEmail={customer?.email ?? ''}
        onSelectAddress={setSelectedAddressId}
        onSaveAddress={handleSaveAddress}
        onChangeCurrency={setCurrency}
        onStepChange={setCheckoutStep}
        onUpdateQty={handleUpdateQty}
        onClearCart={() => setCart([])}
        onOrderPlaced={handleOrderPlaced}
        onOpenAccount={handleOpenAccountFromOrder}
        accountsEnabled={isSupabaseConfigured}
        onClose={() => setDrawerOpen(false)}
      />

      <PolicyModal policyKey={activePolicy} onClose={() => setActivePolicy(null)} />
    </div>
  );
}
