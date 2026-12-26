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
  OrderConfirmation,
  formatMoney,
  hasValidationErrors,
  validateCustomerLogin,
} from '../utils/storeLogic';
import { DashboardSkeletonScreen, InlineSkeletonLoader } from './SkeletonLoader';

interface ShippingCareViewProps {
  customer: CustomerSession | null;
  initialEmail?: string;
  orders: OrderConfirmation[];
  isSupabaseConfigured: boolean;
  isLoadingAccountData: boolean;
  accountError: string;
  onRequestSignIn: (email: string, name: string) => Promise<void>;
  onVerifySignInCode: (email: string, token: string) => Promise<void>;
  onLogout: () => Promise<void>;
  onOpenPolicy: (policy: PolicyKey) => void;
  onOpenBag: () => void;
  onShopAll: () => void;
}

export function ShippingCareView({
  customer,
  initialEmail = '',
  orders,
  isSupabaseConfigured,
  isLoadingAccountData,
  accountError,
  onRequestSignIn,
  onVerifySignInCode,
  onLogout,
  onOpenPolicy,
  onOpenBag,
  onShopAll,
}: ShippingCareViewProps) {
  const [nameInput, setNameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [errors, setErrors] = useState<CustomerLoginErrors>({});
  const [authError, setAuthError] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [isRefreshingInline, setIsRefreshingInline] = useState(false);

  useEffect(() => {
    if (initialEmail) setEmailInput(initialEmail);
  }, [initialEmail]);

  useEffect(() => {
    if (!isRefreshingInline) return;
    const timer = window.setTimeout(() => setIsRefreshingInline(false), 500);
    return () => window.clearTimeout(timer);
  }, [isRefreshingInline]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const validation = validateCustomerLogin({
      name: nameInput,
      email: emailInput,
    });
    setErrors(validation);
    setAuthError('');
    if (hasValidationErrors(validation) || !isSupabaseConfigured) return;

    setIsSendingOtp(true);
    try {
      await onRequestSignIn(emailInput.trim(), nameInput.trim());
      setOtpSent(true);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Could not send the sign-in email.');
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    setAuthError('');
    if (!otpInput.trim()) {
      setAuthError('Enter the verification code from your email.');
      return;
    }

    setIsVerifyingOtp(true);
    try {
      await onVerifySignInCode(emailInput.trim(), otpInput.trim());
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Could not verify the sign-in code.');
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const customerOrders = customer ? orders : [];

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
                Sign In &amp; My Orders
              </h1>
              <p className="text-[17px] text-[#57534E] leading-relaxed">
                Sign in with your checkout email to view your order history, track shipments, check saved bag details, and manage delivery addresses.
              </p>
            </div>

            <form
              onSubmit={handleSubmit}
              noValidate
              className="lg:col-span-7 liquid-glass-card rounded-2xl p-5 sm:p-6 space-y-4"
            >
              {!isSupabaseConfigured && (
                <p role="alert" className="text-[14px] font-medium text-[#B42318]">
                  Customer sign-in is not configured yet. Please contact the store owner.
                </p>
              )}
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

              {otpSent && (
                <div>
                  <label
                    htmlFor="customer-otp"
                    className="block text-[15px] font-semibold text-[#1D1D1F] mb-1.5"
                  >
                    Email Verification Code
                  </label>
                  <input
                    id="customer-otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value)}
                    placeholder="Enter the code from your email"
                    className="w-full min-h-[48px] px-4 rounded-xl border border-white/65 bg-white/15 backdrop-blur-md text-[16px] text-[#1D1D1F] focus:outline-2 focus:outline-[#1D1D1F]"
                  />
                  <p className="mt-1.5 text-[13px] text-[#57534E]">
                    You can also use the secure sign-in link in the email.
                  </p>
                </div>
              )}

              {(authError || accountError) && (
                <p role="alert" className="text-[14px] font-medium text-[#B42318]">
                  {authError || accountError}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="submit"
                  disabled={!isSupabaseConfigured || isSendingOtp || isVerifyingOtp}
                  className="min-h-[48px] px-6 rounded-full liquid-glass-btn text-[16px] font-semibold text-[#1D1D1F] inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span>{isSendingOtp ? 'Sending Email…' : otpSent ? 'Resend Sign-In Email' : 'Send Sign-In Email'}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                {otpSent && (
                  <button
                    type="button"
                    onClick={() => void handleVerifyOtp()}
                    disabled={!isSupabaseConfigured || isSendingOtp || isVerifyingOtp}
                    className="min-h-[48px] px-6 rounded-full liquid-glass-btn text-[16px] font-semibold text-[#1D1D1F] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isVerifyingOtp ? 'Verifying…' : 'Verify Code'}
                  </button>
                )}
                <span className="text-[13px] text-[#57534E]">
                  Guest orders appear after you verify the checkout email. Sign in with the same address used at checkout.
                </span>
              </div>
            </form>
          </div>
        ) : isLoadingAccountData ? (
          <DashboardSkeletonScreen />
        ) : (
          <div className="space-y-6">
            {accountError && (
              <p role="alert" className="rounded-xl border border-[#B42318]/25 bg-white px-4 py-3 text-[14px] font-medium text-[#B42318]">
                {accountError}
              </p>
            )}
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
                  onClick={() => void onLogout()}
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
                  Place a prepaid order or browse the available clothing collection to see live tracking here.
                </p>
                <button
                  type="button"
                  onClick={onShopAll}
                  className="mt-5 min-h-[48px] px-6 rounded-full liquid-glass-btn text-[16px] font-semibold text-[#1D1D1F] cursor-pointer"
                >
                  Browse Collection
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
                          Paid · Processing
                        </span>
                      </div>

                      <ul className="space-y-1.5 text-[15px] text-[#1D1D1F]">
                        {order.items.map((item) => (
                          <li key={`${item.productId}:${item.size ?? ''}`} className="flex justify-between gap-3">
                            <span>
                              {item.name}{item.size ? ` · ${item.sizeLabel ?? 'Size'} ${item.size}` : ''} × {item.quantity}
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
            Orders are packed in plastic-free recyclable mailers and dispatched with tracking.
          </p>
        </div>

        <div className="liquid-glass-card rounded-3xl p-6">
          <PixelSparkleIcon className="w-6 h-6 text-[#1D1D1F] mb-4" />
          <h2 className="text-[18px] font-semibold text-[#1D1D1F]">
            Garment Care
          </h2>
          <p className="mt-2 text-[16px] text-[#57534E] leading-relaxed">
            Follow the care instructions on each product. The Wrap Trousers can be hand washed or gently cold washed and line dried in shade.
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
