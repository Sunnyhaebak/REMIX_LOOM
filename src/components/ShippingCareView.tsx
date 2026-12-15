import { useEffect, useState, FormEvent } from 'react';
import { LogOut, ArrowRight, RefreshCw } from 'lucide-react';
import {
  PixelBagIcon,
  PixelCrateIcon,
  PixelSparkleIcon,
  PixelTruckIcon,
} from './PixelCraftIcons';
import { PolicyKey } from '../data/products';
import {
  CustomerLoginErrors,
  CustomerSession,
  DEMO_CUSTOMER_EMAIL,
  OrderConfirmation,
  filterCustomerOrders,
  formatMoney,
  hasValidationErrors,
  validateCustomerLogin,
} from '../utils/storeLogic';
import { DashboardSkeletonScreen, InlineSkeletonLoader } from './SkeletonLoader';

interface ShippingCareViewProps {
  customer: CustomerSession | null;
  orders: OrderConfirmation[];
  onLogin: (session: CustomerSession) => void;
  onLogout: () => void;
  onOpenPolicy: (policy: PolicyKey) => void;
  onOpenBag: () => void;
  onShopAll: () => void;
}

export function ShippingCareView({
  customer,
  orders,
  onLogin,
  onLogout,
  onOpenPolicy,
  onOpenBag,
  onShopAll,
}: ShippingCareViewProps) {
  const [nameInput, setNameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [errors, setErrors] = useState<CustomerLoginErrors>({});
  const [isLoadingDashboard, setIsLoadingDashboard] = useState(false);
  const [isRefreshingInline, setIsRefreshingInline] = useState(false);

  useEffect(() => {
    if (!isLoadingDashboard) return;
    const timer = window.setTimeout(() => setIsLoadingDashboard(false), 450);
    return () => window.clearTimeout(timer);
  }, [isLoadingDashboard]);

  useEffect(() => {
    if (!isRefreshingInline) return;
    const timer = window.setTimeout(() => setIsRefreshingInline(false), 500);
    return () => window.clearTimeout(timer);
  }, [isRefreshingInline]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const validation = validateCustomerLogin({
      name: nameInput,
      email: emailInput,
    });
    setErrors(validation);
    if (!hasValidationErrors(validation)) {
      setIsLoadingDashboard(true);
      onLogin({
        name: nameInput.trim(),
        email: emailInput.trim(),
      });
    }
  };

  const handleFillDemo = () => {
    setNameInput('Meera Nair');
    setEmailInput(DEMO_CUSTOMER_EMAIL);
    setErrors({});
  };

  const customerOrders = customer
    ? filterCustomerOrders(orders, customer.email)
    : [];

  return (
    <section
      id="shipping-care"
      aria-label="Shipping and Care"
      className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-[72px] sm:pt-[76px] pb-12 sm:pb-16 space-y-10"
    >
      {/* Customer Login & Order Dashboard */}
      <div className="liquid-glass rounded-3xl p-6 sm:p-10">
        {!customer ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-3">
              <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#1D1D1F]">
                Shipping &amp; Care
              </h1>
              <p className="text-[17px] text-[#57534E] leading-relaxed">
                Sign in with the email used at checkout to check your prepaid order status, tracking reference, and parcel care guide.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleFillDemo}
                  className="min-h-[44px] px-4 rounded-full liquid-glass-btn text-[14px] font-medium text-[#1D1D1F] transition-all cursor-pointer"
                >
                  Use Sample Account ({DEMO_CUSTOMER_EMAIL})
                </button>
              </div>
            </div>

            <form
              onSubmit={handleSubmit}
              noValidate
              className="lg:col-span-7 liquid-glass-card rounded-2xl p-5 sm:p-6 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="customer-name"
                    className="block text-[15px] font-semibold text-[#1D1D1F] mb-1.5"
                  >
                    Full Name
                  </label>
                  <input
                    id="customer-name"
                    type="text"
                    value={nameInput}
                    onChange={(e) => {
                      setNameInput(e.target.value);
                      if (errors.name) setErrors({ ...errors, name: undefined });
                    }}
                    placeholder="e.g. Meera Nair"
                    className="w-full min-h-[48px] px-4 rounded-xl border border-white/65 bg-white/15 backdrop-blur-md text-[16px] text-[#1D1D1F] focus:outline-2 focus:outline-[#1D1D1F]"
                  />
                  {errors.name && (
                    <p className="mt-1.5 text-[14px] text-[#B42318] font-medium">
                      {errors.name}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="customer-email"
                    className="block text-[15px] font-semibold text-[#1D1D1F] mb-1.5"
                  >
                    Order Email
                  </label>
                  <input
                    id="customer-email"
                    type="email"
                    value={emailInput}
                    onChange={(e) => {
                      setEmailInput(e.target.value);
                      if (errors.email) setErrors({ ...errors, email: undefined });
                    }}
                    placeholder="you@example.com"
                    className="w-full min-h-[48px] px-4 rounded-xl border border-white/65 bg-white/15 backdrop-blur-md text-[16px] text-[#1D1D1F] focus:outline-2 focus:outline-[#1D1D1F]"
                  />
                  {errors.email && (
                    <p className="mt-1.5 text-[14px] text-[#B42318] font-medium">
                      {errors.email}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="submit"
                  className="min-h-[48px] px-6 rounded-full liquid-glass-btn text-[16px] font-semibold text-[#1D1D1F] inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>Sign In &amp; View Orders</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <span className="text-[13px] text-[#57534E]">
                  Any order placed in Bag appears here automatically.
                </span>
              </div>
            </form>
          </div>
        ) : isLoadingDashboard ? (
          <DashboardSkeletonScreen />
        ) : (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/75 pb-5">
              <div>
                <p className="text-[14px] font-medium text-[#57534E]">
                  Signed in as {customer.email}
                </p>
                <h1 className="font-display text-3xl font-medium text-[#1D1D1F] mt-1">
                  Welcome back, {customer.name}
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsRefreshingInline(true)}
                  className="min-h-[44px] px-4 rounded-full liquid-glass-btn text-[15px] font-medium text-[#1D1D1F] inline-flex items-center gap-2 cursor-pointer"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${isRefreshingInline ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>Refresh Status</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenBag}
                  className="min-h-[44px] px-5 rounded-full liquid-glass-btn text-[15px] font-semibold text-[#1D1D1F] inline-flex items-center gap-2 cursor-pointer"
                >
                  <PixelBagIcon className="w-4 h-4" />
                  <span>Check Bag</span>
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  className="min-h-[44px] px-4 rounded-full liquid-glass-btn text-[15px] font-medium text-[#1D1D1F] inline-flex items-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>

            {isRefreshingInline ? (
              <InlineSkeletonLoader label="Refreshing shipment tracking" />
            ) : customerOrders.length === 0 ? (
              <div className="liquid-glass-card rounded-2xl p-8 text-center">
                <p className="font-display text-xl text-[#1D1D1F]">
                  No orders found for {customer.email}
                </p>
                <p className="mt-2 text-[16px] text-[#57534E]">
                  Place a prepaid order in your bag or browse our totes to see live tracking here.
                </p>
                <button
                  type="button"
                  onClick={onShopAll}
                  className="mt-5 min-h-[48px] px-6 rounded-full liquid-glass-btn text-[16px] font-semibold text-[#1D1D1F] cursor-pointer"
                >
                  Browse Totes
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <h2 className="text-[18px] font-semibold text-[#1D1D1F]">
                  Your Prepaid Orders ({customerOrders.length})
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {customerOrders.map((order) => (
                    <article
                      key={order.orderNumber}
                      className="liquid-glass-card rounded-2xl p-5 sm:p-6 space-y-4"
                    >
                      <div className="flex items-start justify-between gap-4 border-b border-white/75 pb-3">
                        <div>
                          <p className="font-display text-xl font-medium text-[#1D1D1F] tabular-nums">
                            Order {order.orderNumber}
                          </p>
                          <p className="text-[14px] text-[#57534E] tabular-nums">
                            Tracking: {order.trackingCode}
                          </p>
                        </div>
                        <span className="text-[14px] font-semibold text-[#1D1D1F]">
                          Prepaid · Dispatched
                        </span>
                      </div>

                      <ul className="space-y-1.5 text-[15px] text-[#1D1D1F]">
                        {order.items.map((item) => (
                          <li key={item.productId} className="flex justify-between gap-3">
                            <span>
                              {item.name} × {item.quantity}
                            </span>
                            <span className="font-medium tabular-nums shrink-0">
                              {formatMoney(item.lineTotal, order.currency)}
                            </span>
                          </li>
                        ))}
                      </ul>

                      <div className="border-t border-white/75 pt-3 flex justify-between text-[16px] font-semibold text-[#1D1D1F]">
                        <span>Total Paid</span>
                        <span className="tabular-nums">
                          {formatMoney(order.total, order.currency)}
                        </span>
                      </div>

                      <p className="text-[14px] text-[#57534E]">
                        Delivering to {order.address.street}, {order.address.city}{' '}
                        {order.address.postalCode}, {order.address.country}
                      </p>
                    </article>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Shipping & Care Standards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="liquid-glass-card rounded-3xl p-6">
          <PixelTruckIcon className="w-6 h-6 text-[#1D1D1F] mb-4" />
          <h2 className="text-[18px] font-semibold text-[#1D1D1F]">
            Insured Worldwide Dispatch
          </h2>
          <p className="mt-2 text-[16px] text-[#57534E] leading-relaxed">
            Domestic deliveries arrive in 2–4 business days; international parcels arrive in 5–9 business days with automated tracking updates.
          </p>
        </div>

        <div className="liquid-glass-card rounded-3xl p-6">
          <PixelCrateIcon className="w-6 h-6 text-[#1D1D1F] mb-4" />
          <h2 className="text-[18px] font-semibold text-[#1D1D1F]">
            Flat Recyclable Packaging
          </h2>
          <p className="mt-2 text-[16px] text-[#57534E] leading-relaxed">
            Every tote ships flat inside a plastic-free recyclable mailer box so handles never crease in transit.
          </p>
        </div>

        <div className="liquid-glass-card rounded-3xl p-6">
          <PixelSparkleIcon className="w-6 h-6 text-[#1D1D1F] mb-4" />
          <h2 className="text-[18px] font-semibold text-[#1D1D1F]">
            Canvas &amp; Microsuede Care
          </h2>
          <p className="mt-2 text-[16px] text-[#57534E] leading-relaxed">
            Spot clean 14–16 oz canvas with cool water and mild soap; gently brush water-resistant microsuede with a soft dry cloth.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => onOpenPolicy('shipping')}
          className="min-h-[48px] px-5 rounded-full liquid-glass-btn text-[15px] font-semibold text-[#1D1D1F] cursor-pointer"
        >
          Read Full Shipping Policy
        </button>
        <button
          type="button"
          onClick={() => onOpenPolicy('returns')}
          className="min-h-[48px] px-5 rounded-full liquid-glass-btn text-[15px] font-medium text-[#1D1D1F] cursor-pointer"
        >
          Read Return &amp; Refund Policy
        </button>
      </div>
    </section>
  );
}
