import { useEffect, useState, FormEvent } from 'react';
import {
  X,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  ArrowLeft,
  MapPin,
} from 'lucide-react';
import { PixelShieldIcon } from './PixelCraftIcons';
import { PRODUCTS, type Product } from '../data/products';
import {
  AddressTag,
  AddressValidationErrors,
  CartItem,
  CheckoutStep,
  CurrencyCode,
  OrderConfirmation,
  SavedAddress,
  ShippingAddress,
  calculateTotals,
  formatMoney,
  getUnitPrice,
  hasValidationErrors,
  validateShippingAddress,
} from '../utils/storeLogic';
import { InlineSkeletonLoader } from './SkeletonLoader';

interface RazorpayOrderResponse {
  keyId: string;
  order: {
    id: string;
    amount: number;
    currency: CurrencyCode;
  };
  orderData: OrderConfirmation;
}

interface RazorpayPaymentResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface PaymentAttempt {
  cart: CartItem[];
  currency: CurrencyCode;
  address: ShippingAddress;
}

interface PendingPayment {
  response: RazorpayPaymentResponse;
  attempt: PaymentAttempt;
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: CurrencyCode;
  name: string;
  description: string;
  order_id: string;
  prefill: { name: string; email: string; contact: string };
  theme: { color: string };
  handler: (response: RazorpayPaymentResponse) => void | Promise<void>;
  modal: { ondismiss: () => void };
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => { open: () => void };
  }
}

function loadRazorpayCheckout(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => {
      if (window.Razorpay) {
        resolve();
      } else {
        reject(new Error('Razorpay Checkout could not be initialized. Please try again.'));
      }
    };
    script.onerror = () => reject(new Error('Unable to load Razorpay Checkout. Check your connection and try again.'));
    document.body.appendChild(script);
  });
}

class ApiResponseError extends Error {
  constructor(message: string, readonly retryable = false) {
    super(message);
  }
}

async function readApiResponse<T>(response: Response): Promise<T> {
  const result = await response.json() as T & {
    error?: string;
    retryable?: boolean;
  };
  if (!response.ok) {
    throw new ApiResponseError(
      result.error || 'Payment could not be processed. Please try again.',
      result.retryable
    );
  }
  return result;
}

interface CheckoutDrawerProps {
  open: boolean;
  step: CheckoutStep;
  cart: CartItem[];
  catalog?: Product[];
  currency: CurrencyCode;
  savedAddresses: SavedAddress[];
  selectedAddressId: string;
  onSelectAddress: (id: string) => void;
  onSaveAddress: (label: AddressTag, address: ShippingAddress) => Promise<void>;
  onChangeCurrency: (currency: CurrencyCode) => void;
  onStepChange: (step: CheckoutStep) => void;
  onUpdateQty: (productId: string, qty: number, size?: string) => void;
  onClearCart: () => void;
  onOrderPlaced?: (order: OrderConfirmation) => void;
  accessToken: string | null;
  customerEmail?: string;
  onOpenAccount: (email: string) => void;
  accountsEnabled: boolean;
  onClose: () => void;
}

const EMPTY_ADDRESS: ShippingAddress = {
  fullName: '',
  email: '',
  phone: '',
  street: '',
  city: '',
  postalCode: '',
  country: 'India',
};

const COUNTRIES = [
  'India',
  'United States',
  'United Kingdom',
  'Canada',
  'Singapore',
  'Australia',
  'Germany',
  'France',
  'Japan',
  'United Arab Emirates',
];

export function CheckoutDrawer({
  open,
  step,
  cart,
  catalog = PRODUCTS,
  currency,
  savedAddresses,
  selectedAddressId,
  onSelectAddress,
  onSaveAddress,
  onChangeCurrency,
  onStepChange,
  onUpdateQty,
  onClearCart,
  onOrderPlaced,
  accessToken,
  customerEmail = '',
  onOpenAccount,
  accountsEnabled,
  onClose,
}: CheckoutDrawerProps) {
  const [address, setAddress] = useState<ShippingAddress>(EMPTY_ADDRESS);
  const [addressTag, setAddressTag] = useState<AddressTag>('Home');
  const [errors, setErrors] = useState<AddressValidationErrors>({});
  const [addressSaveError, setAddressSaveError] = useState('');
  const [confirmation, setConfirmation] = useState<OrderConfirmation | null>(null);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const [pendingPayment, setPendingPayment] = useState<PendingPayment | null>(null);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  if (!open) return null;

  const totals = calculateTotals(cart, currency, catalog);
  const activeSaved =
    savedAddresses.find((entry) => entry.id === selectedAddressId) ??
    savedAddresses[0] ??
    null;

  const handleOpenNewAddress = (prefillFromActive = false) => {
    setErrors({});
    if (prefillFromActive && activeSaved) {
      setAddressTag(activeSaved.label);
      setAddress({
        ...activeSaved.address,
        email: activeSaved.address.email || customerEmail,
      });
    } else {
      setAddressTag('Other');
      setAddress({
        ...EMPTY_ADDRESS,
        email: customerEmail,
      });
    }
    onStepChange('address');
  };

  const handleAddressSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken) {
      onOpenAccount(address.email);
      return;
    }
    const validation = validateShippingAddress(address);
    setErrors(validation);
    setAddressSaveError('');
    if (hasValidationErrors(validation)) return;

    try {
      await onSaveAddress(addressTag, address);
      onStepChange('payment');
    } catch (error) {
      setAddressSaveError(
        error instanceof Error ? error.message : 'Could not save your address.'
      );
    }
  };

  const verifyPayment = async (
    payment: RazorpayPaymentResponse,
    attempt: PaymentAttempt
  ) => {
    setIsProcessingPayment(true);
    setPaymentError('');

    try {
      const verificationResponse = await fetch('/api/razorpay/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payment),
      });
      const verified = await readApiResponse<{
        verified: true;
        amount: number;
        currency: CurrencyCode;
        orderData: OrderConfirmation;
      }>(verificationResponse);
      const expectedAmount = Math.round(
        calculateTotals(attempt.cart, attempt.currency, catalog).total * 100
      );
      if (verified.amount !== expectedAmount || verified.currency !== attempt.currency) {
        throw new Error('The confirmed payment does not match your order total.');
      }

      const receipt = verified.orderData;
      setConfirmation(receipt);
      setPendingPayment(null);
      onOrderPlaced?.(receipt);
      onClearCart();
      onStepChange('confirmed');
    } catch (error) {
      if (error instanceof ApiResponseError && error.retryable) {
        setPendingPayment(null);
      }
      const message = error instanceof Error
        ? error.message
        : 'Payment verification failed.';
      setPaymentError(`${message} Verify this same payment before starting another checkout.`);
    } finally {
      setIsProcessingPayment(false);
    }
  };

  const handlePlaceOrder = async () => {
    if (isProcessingPayment) return;
    if (!accessToken) {
      setPaymentError('Please sign in or create an account before paying.');
      onOpenAccount(activeSaved?.address.email ?? address.email);
      return;
    }
    if (pendingPayment) {
      await verifyPayment(pendingPayment.response, pendingPayment.attempt);
      return;
    }

    const attempt: PaymentAttempt = {
      cart: cart.map((item) => ({ ...item })),
      currency,
      address: { ...(activeSaved ? activeSaved.address : address) },
    };
    setIsProcessingPayment(true);
    setPaymentError('');

    try {
      const orderResponse = await fetch('/api/razorpay/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify({
          cart: attempt.cart,
          currency: attempt.currency,
          address: attempt.address,
        }),
      });
      const { keyId, order } = await readApiResponse<RazorpayOrderResponse>(orderResponse);
      if (
        !keyId ||
        !order.id ||
        order.currency !== attempt.currency ||
        order.amount !== Math.round(totals.total * 100)
      ) {
        throw new Error('The payment order does not match your cart total. Please refresh and try again.');
      }
      await loadRazorpayCheckout();

      if (!window.Razorpay) {
        throw new Error('Razorpay Checkout could not be initialized. Please try again.');
      }

      const checkout = new window.Razorpay({
        key: keyId,
        amount: order.amount,
        currency: order.currency,
        name: 'MEIN CRAFTR',
        description: 'Prepaid order',
        order_id: order.id,
        prefill: {
          name: attempt.address.fullName,
          email: attempt.address.email,
          contact: attempt.address.phone,
        },
        theme: { color: '#1D1D1F' },
        handler: (payment) => {
          setPendingPayment({ response: payment, attempt });
          return verifyPayment(payment, attempt);
        },
        modal: {
          ondismiss: () => setIsProcessingPayment(false),
        },
      });
      checkout.open();
    } catch (error) {
      setPaymentError(
        error instanceof Error ? error.message : 'Unable to start Razorpay Checkout. Please try again.'
      );
      setIsProcessingPayment(false);
    }
  };

  const handleCloseAfterConfirm = () => {
    setConfirmation(null);
    onStepChange('bag');
    onClose();
  };

  return (
    <div
      className="checkout-backdrop fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag and 3-Step Prepaid Checkout"
    >
      <div className="checkout-drawer-panel w-full max-w-[540px] h-full flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/50 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-medium text-[#1D1D1F]">
              {step === 'bag' && 'Your Bag'}
              {step === 'address' && 'Shipping Details'}
              {step === 'payment' && 'Prepaid Payment'}
              {step === 'confirmed' && 'Order Confirmed'}
            </h2>
            {step !== 'confirmed' && (
              <p className="text-[14px] text-[#57534E] mt-0.5 tabular-nums">
                Prepaid Checkout · Bag · Shipping · Payment
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={step === 'confirmed' ? handleCloseAfterConfirm : onClose}
            aria-label="Close bag and checkout"
            className="min-h-[48px] px-3.5 inline-flex items-center gap-1.5 rounded-full liquid-glass-btn text-[15px] font-medium text-[#1D1D1F] cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
            <span>Close</span>
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-6 pb-8">
          {/* Step 1: Bag */}
          {step === 'bag' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between liquid-glass-card rounded-2xl px-4 py-3">
                <label
                  htmlFor="drawer-currency"
                  className="text-[15px] font-medium text-[#1D1D1F]"
                >
                  Display Currency
                </label>
                <select
                  id="drawer-currency"
                  value={currency}
                  onChange={(e) => onChangeCurrency(e.target.value as CurrencyCode)}
                  className="min-h-[40px] px-3 rounded-xl border border-white/65 bg-white/15 text-[15px] font-semibold text-[#1D1D1F]"
                >
                  <option value="USD">USD ($)</option>
                  <option value="INR">INR (₹)</option>
                  <option value="EUR">EUR (€)</option>
                </select>
              </div>

              {cart.length === 0 ? (
                <div className="liquid-glass-card rounded-3xl p-8 text-center">
                  <p className="font-display text-xl text-[#1D1D1F]">
                    Your bag is currently empty
                  </p>
                  <p className="mt-2 text-[16px] text-[#57534E]">
                    Explore the Wrap Trousers and see the upcoming clothing and accessory collections.
                  </p>
                  <button
                    type="button"
                    onClick={onClose}
                    className="mt-6 min-h-[48px] px-6 rounded-full liquid-glass-btn text-[#1D1D1F] text-[16px] font-semibold cursor-pointer"
                  >
                    Browse Collection
                  </button>
                </div>
              ) : (
                <>
                  <div className="liquid-glass-card rounded-2xl px-4 py-3 text-[15px] text-[#1D1D1F]">
                    {totals.qualifiesFreeShipping ? (
                      <span className="font-medium text-[#1D1D1F]">
                        Your order qualifies for free insured worldwide shipping.
                      </span>
                    ) : (
                      <span>
                        Add{' '}
                        <strong className="tabular-nums">
                          {formatMoney(totals.freeShippingRemaining, currency)}
                        </strong>{' '}
                        more for free insured worldwide shipping.
                      </span>
                    )}
                  </div>

                  {!accessToken && (
                    <div className="liquid-glass-card rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                      <p className="text-[14px] text-[#57534E] leading-snug">
                        <strong className="text-[#1D1D1F] font-medium">
                          Sign in required to checkout.
                        </strong>{' '}
                        Sign in or create an account so every order is saved to your order history. Your bag stays saved.
                      </p>
                      <button
                        type="button"
                        onClick={() => onOpenAccount('')}
                        className="min-h-[38px] px-4 rounded-full liquid-glass-btn text-[13.5px] font-semibold text-[#1D1D1F] whitespace-nowrap cursor-pointer"
                      >
                        Sign in / Create account
                      </button>
                    </div>
                  )}

                  {/* One-Tap Saved Delivery Address Selector */}
                  <div className="liquid-glass-card rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#1D1D1F]">
                        <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Deliver to</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleOpenNewAddress(false)}
                        className="min-h-[34px] px-3 rounded-full liquid-glass-btn text-[13px] font-medium text-[#1D1D1F] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Add New</span>
                      </button>
                    </div>

                    {savedAddresses.length > 0 && (
                      <div
                        role="group"
                        aria-label="Choose saved delivery address"
                        className="flex flex-wrap items-center gap-2"
                      >
                        {savedAddresses.map((entry) => {
                          const selected = activeSaved?.id === entry.id;
                          return (
                            <button
                              key={entry.id}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => onSelectAddress(entry.id)}
                              className={`min-h-[38px] px-4 rounded-full text-[14px] transition-all cursor-pointer ${
                                selected
                                  ? 'liquid-glass-btn font-semibold text-[#1D1D1F]'
                                  : 'border border-white/60 bg-white/10 text-[#57534E] hover:text-[#1D1D1F] hover:bg-white/25'
                              }`}
                            >
                              {entry.label}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {activeSaved && (
                      <p className="text-[13.5px] text-[#57534E] leading-snug">
                        <strong className="text-[#1D1D1F] font-medium">
                          {activeSaved.address.fullName}
                        </strong>{' '}
                        · {activeSaved.address.street}, {activeSaved.address.city}{' '}
                        {activeSaved.address.postalCode}
                      </p>
                    )}
                  </div>

                  <ul className="space-y-3">
                    {cart.map((item) => {
                      const product = catalog.find((p) => p.id === item.productId);
                      if (!product) return null;
                      const unitPrice = getUnitPrice(product, currency);
                      return (
                        <li
                          key={`${item.productId}:${item.size ?? ''}`}
                          className="liquid-glass-card rounded-2xl p-4 flex gap-4 items-center"
                        >
                          <img
                            src={product.cutoutImage}
                            alt={product.name}
                            referrerPolicy="no-referrer"
                            className="w-20 h-20 rounded-xl object-contain p-1.5 bg-white/15 border border-white/55 shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <p className="font-display text-[17px] font-medium text-[#1D1D1F] truncate">
                              {product.name}
                            </p>
                            {item.size && (
                              <p className="text-sm font-medium text-[#1D1D1F]">
                                {product.line === 'pants' ? 'Waist' : 'Size'}: {item.size}
                              </p>
                            )}
                            <p className="text-[14px] text-[#57534E] tabular-nums">
                              {formatMoney(unitPrice, currency)} each ·{' '}
                              {product.cardMeta ?? `${product.dimensions.widthCm} × ${product.dimensions.heightCm} cm`}
                            </p>
                            <div className="mt-3 flex items-center justify-between gap-2">
                              <div className="inline-flex items-center border border-white/65 rounded-full bg-white/15">
                                <button
                                  type="button"
                                  aria-label={`Decrease quantity of ${product.name}`}
                                  onClick={() =>
                                    onUpdateQty(item.productId, item.quantity - 1, item.size)
                                  }
                                  className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center text-[#1D1D1F] hover:bg-white/25 rounded-full cursor-pointer"
                                >
                                  <Minus className="w-4 h-4" aria-hidden="true" />
                                </button>
                                <span className="w-8 text-center text-[15px] font-semibold tabular-nums">
                                  {item.quantity}
                                </span>
                                <button
                                  type="button"
                                  aria-label={`Increase quantity of ${product.name}`}
                                  onClick={() =>
                                    onUpdateQty(item.productId, item.quantity + 1, item.size)
                                  }
                                  className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center text-[#1D1D1F] cursor-pointer"
                                >
                                  <Plus className="w-4 h-4" aria-hidden="true" />
                                </button>
                              </div>

                              <button
                                type="button"
                                aria-label={`Remove ${product.name}`}
                                onClick={() => onUpdateQty(item.productId, 0, item.size)}
                                className="min-h-[40px] px-2.5 inline-flex items-center gap-1 text-[14px] text-[#57534E] hover:text-[#1D1D1F] cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                                <span>Remove</span>
                              </button>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
            </div>
          )}

          {/* Step 2: Shipping Address */}
          {step === 'address' && (
            <form
              id="checkout-address-form"
              onSubmit={handleAddressSubmit}
              noValidate
              className="space-y-4 liquid-glass-card rounded-2xl p-5 sm:p-6"
            >
              {addressSaveError && (
                <p role="alert" className="text-[14px] font-medium text-[#B42318]">
                  {addressSaveError}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onStepChange(activeSaved ? 'payment' : 'bag')}
                  className="min-h-[44px] px-4 rounded-full liquid-glass-btn inline-flex items-center gap-1.5 text-[15px] font-medium text-[#1D1D1F] cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>{activeSaved ? 'Back to Checkout' : 'Back to Bag'}</span>
                </button>
                {!accessToken && (
                  <button
                    type="button"
                    onClick={() => onOpenAccount(address.email)}
                    className="text-[13.5px] font-semibold text-[#1D1D1F] underline underline-offset-4 cursor-pointer"
                  >
                    Sign in required to continue
                  </button>
                )}
              </div>

              {!accessToken && (
                <div className="rounded-xl border border-white/65 bg-white/15 p-4 text-[14px] text-[#57534E]">
                  <strong className="text-[#1D1D1F] font-medium">Account required.</strong>{' '}
                  Sign in or create an account before saving your address and paying so this order stays in your order history.
                </div>
              )}

              <div>
                <span className="block text-[14px] font-semibold text-[#1D1D1F] mb-2">
                  Save Address As
                </span>
                <div
                  role="group"
                  aria-label="Address label"
                  className="inline-flex items-center gap-2"
                >
                  {(['Home', 'Work', 'Other'] as AddressTag[]).map((tag) => {
                    const active = addressTag === tag;
                    return (
                      <button
                        key={tag}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setAddressTag(tag)}
                        className={`min-h-[40px] px-4 rounded-full text-[14px] transition-all cursor-pointer ${
                          active
                            ? 'liquid-glass-btn font-semibold text-[#1D1D1F]'
                            : 'border border-white/60 bg-white/10 text-[#57534E] hover:text-[#1D1D1F]'
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="addr-name"
                  className="block text-[15px] font-semibold text-[#1D1D1F] mb-1.5"
                >
                  Full Name
                </label>
                <input
                  id="addr-name"
                  type="text"
                  value={address.fullName}
                  onChange={(e) => {
                    setAddress({ ...address, fullName: e.target.value });
                    if (errors.fullName) setErrors({ ...errors, fullName: undefined });
                  }}
                  placeholder="e.g. Meera Nair"
                  className="w-full min-h-[48px] px-4 rounded-xl border border-white/65 bg-white/20 text-[16px] text-[#1D1D1F] focus:outline-2 focus:outline-[#1D1D1F]"
                />
                {errors.fullName && (
                  <p className="mt-1.5 text-[14px] text-[#B42318] font-medium">
                    {errors.fullName}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="addr-email"
                    className="block text-[15px] font-semibold text-[#1D1D1F] mb-1.5"
                  >
                    Email for Tracking
                  </label>
                  <input
                    id="addr-email"
                    type="email"
                    value={address.email}
                    onChange={(e) => {
                      setAddress({ ...address, email: e.target.value });
                      if (errors.email) setErrors({ ...errors, email: undefined });
                    }}
                    placeholder="you@example.com"
                    className="w-full min-h-[48px] px-4 rounded-xl border border-white/65 bg-white/15 text-[16px] text-[#1D1D1F] focus:outline-2 focus:outline-[#1D1D1F]"
                  />
                  {errors.email && (
                    <p className="mt-1.5 text-[14px] text-[#B42318] font-medium">
                      {errors.email}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="addr-phone"
                    className="block text-[15px] font-semibold text-[#1D1D1F] mb-1.5"
                  >
                    WhatsApp / Mobile
                  </label>
                  <input
                    id="addr-phone"
                    type="tel"
                    value={address.phone}
                    onChange={(e) => {
                      setAddress({ ...address, phone: e.target.value });
                      if (errors.phone) setErrors({ ...errors, phone: undefined });
                    }}
                    placeholder="+91 98765 43210"
                    className="w-full min-h-[48px] px-4 rounded-xl border border-white/65 bg-white/15 text-[16px] text-[#1D1D1F] focus:outline-2 focus:outline-[#1D1D1F]"
                  />
                  {errors.phone && (
                    <p className="mt-1.5 text-[14px] text-[#B42318] font-medium">
                      {errors.phone}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="addr-street"
                  className="block text-[15px] font-semibold text-[#1D1D1F] mb-1.5"
                >
                  Street Address &amp; Apartment
                </label>
                <input
                  id="addr-street"
                  type="text"
                  value={address.street}
                  onChange={(e) => {
                    setAddress({ ...address, street: e.target.value });
                    if (errors.street) setErrors({ ...errors, street: undefined });
                  }}
                  placeholder="House / Flat No., Street, Landmark"
                  className="w-full min-h-[48px] px-4 rounded-xl border border-white/65 bg-white/15 text-[16px] text-[#1D1D1F] focus:outline-2 focus:outline-[#1D1D1F]"
                />
                {errors.street && (
                  <p className="mt-1.5 text-[14px] text-[#B42318] font-medium">
                    {errors.street}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="addr-city"
                    className="block text-[15px] font-semibold text-[#1D1D1F] mb-1.5"
                  >
                    City
                  </label>
                  <input
                    id="addr-city"
                    type="text"
                    value={address.city}
                    onChange={(e) => {
                      setAddress({ ...address, city: e.target.value });
                      if (errors.city) setErrors({ ...errors, city: undefined });
                    }}
                    placeholder="Bengaluru"
                    className="w-full min-h-[48px] px-4 rounded-xl border border-white/65 bg-white/15 text-[16px] text-[#1D1D1F] focus:outline-2 focus:outline-[#1D1D1F]"
                  />
                  {errors.city && (
                    <p className="mt-1.5 text-[14px] text-[#B42318] font-medium">
                      {errors.city}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="addr-postal"
                    className="block text-[15px] font-semibold text-[#1D1D1F] mb-1.5"
                  >
                    Postal / PIN Code
                  </label>
                  <input
                    id="addr-postal"
                    type="text"
                    value={address.postalCode}
                    onChange={(e) => {
                      setAddress({ ...address, postalCode: e.target.value });
                      if (errors.postalCode)
                        setErrors({ ...errors, postalCode: undefined });
                    }}
                    placeholder="560038"
                    className="w-full min-h-[48px] px-4 rounded-xl border border-white/65 bg-white/15 text-[16px] text-[#1D1D1F] focus:outline-2 focus:outline-[#1D1D1F]"
                  />
                  {errors.postalCode && (
                    <p className="mt-1.5 text-[14px] text-[#B42318] font-medium">
                      {errors.postalCode}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="addr-country"
                  className="block text-[15px] font-semibold text-[#1D1D1F] mb-1.5"
                >
                  Country
                </label>
                <select
                  id="addr-country"
                  value={address.country}
                  onChange={(e) => setAddress({ ...address, country: e.target.value })}
                  className="w-full min-h-[48px] px-4 rounded-xl border border-white/65 bg-white/15 text-[16px] text-[#1D1D1F] focus:outline-2 focus:outline-[#1D1D1F]"
                >
                  {COUNTRIES.map((country) => (
                    <option key={country} value={country}>
                      {country}
                    </option>
                  ))}
                </select>
              </div>
            </form>
          )}

          {/* Step 3: Prepaid Payment */}
          {step === 'payment' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onStepChange('bag')}
                  className="min-h-[44px] px-4 rounded-full liquid-glass-btn inline-flex items-center gap-1.5 text-[15px] font-medium text-[#1D1D1F] cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>Back to Bag</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenNewAddress(false)}
                  className="min-h-[44px] px-4 rounded-full liquid-glass-btn inline-flex items-center gap-1.5 text-[14px] font-medium text-[#1D1D1F] cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>New Address</span>
                </button>
              </div>

              <div className="liquid-glass-card rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[14px] font-semibold text-[#57534E]">Delivering to</p>
                  <button
                    type="button"
                    onClick={() => handleOpenNewAddress(true)}
                    className="text-[13px] font-medium text-[#1D1D1F] underline underline-offset-4 cursor-pointer"
                  >
                    Edit selected
                  </button>
                </div>

                {savedAddresses.length > 0 && (
                  <div
                    role="group"
                    aria-label="Switch saved address"
                    className="flex flex-wrap items-center gap-2"
                  >
                    {savedAddresses.map((entry) => {
                      const selected = activeSaved?.id === entry.id;
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => onSelectAddress(entry.id)}
                          className={`min-h-[38px] px-4 rounded-full text-[14px] transition-all cursor-pointer ${
                            selected
                              ? 'liquid-glass-btn font-semibold text-[#1D1D1F]'
                              : 'border border-white/60 bg-white/10 text-[#57534E] hover:text-[#1D1D1F] hover:bg-white/25'
                          }`}
                        >
                          {entry.label}
                        </button>
                      );
                    })}
                  </div>
                )}

                {activeSaved && (
                  <div>
                    <p className="text-[17px] font-semibold text-[#1D1D1F]">
                      {activeSaved.address.fullName}
                    </p>
                    <p className="text-[15px] text-[#57534E]">
                      {activeSaved.address.street}, {activeSaved.address.city}{' '}
                      {activeSaved.address.postalCode}, {activeSaved.address.country}
                    </p>
                    <p className="mt-1 text-[14px] text-[#57534E]">
                      Tracking alerts: {activeSaved.address.phone} · {activeSaved.address.email}
                    </p>
                  </div>
                )}
              </div>

              <div className="liquid-glass-card rounded-2xl p-5 space-y-3">
                <h3 className="font-display text-xl text-[#1D1D1F]">
                  Pay securely with Razorpay
                </h3>
                <p className="text-[14px] text-[#57534E]">
                  Choose an available payment method in Razorpay Checkout. Your payment is verified securely before an order is confirmed.
                </p>
                {paymentError && (
                  <p role="alert" className="text-[14px] font-medium text-[#B42318]">
                    {paymentError}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Step 4: Order Confirmed */}
          {step === 'confirmed' && confirmation && (
            <div className="liquid-glass-card rounded-2xl p-6 space-y-5">
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="w-8 h-8 text-[#1D1D1F] shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <h3 className="font-display text-2xl font-medium text-[#1D1D1F]">
                    Order {confirmation.orderNumber} Confirmed
                  </h3>
                  <p className="mt-1 text-[16px] text-[#57534E]">
                    Thank you, {confirmation.address.fullName}. Your prepaid shipment is scheduled for flat recyclable dispatch.
                  </p>
                </div>
              </div>

              <div className="bg-white/15 border border-white/65 rounded-xl p-4 space-y-1.5 text-[15px]">
                <p className="font-semibold text-[#1D1D1F]">
                  Automated Tracking Link Sent
                </p>
                <p className="text-[#57534E]">
                  WhatsApp ({confirmation.address.phone}) &amp; Email ({confirmation.address.email})
                </p>
                <p className="text-[#1D1D1F] font-semibold tabular-nums">
                  Tracking Reference: {confirmation.trackingCode}
                </p>
              </div>

              <div className="border-t border-b border-[#E7E2D8] py-4 space-y-2">
                {confirmation.items.map((item) => (
                  <div
                    key={`${item.productId}:${item.size ?? ''}`}
                    className="flex justify-between text-[16px] text-[#1D1D1F]"
                  >
                    <span>
                      {item.name}{item.size ? ` · ${item.sizeLabel ?? 'Size'} ${item.size}` : ''} × {item.quantity}
                    </span>
                    <span className="font-medium tabular-nums">
                      {formatMoney(item.lineTotal, confirmation.currency)}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between text-[15px] text-[#57534E] pt-2">
                  <span>Insured Tracked Shipping</span>
                  <span className="tabular-nums">
                    {confirmation.shippingCost === 0
                      ? 'Free'
                      : formatMoney(confirmation.shippingCost, confirmation.currency)}
                  </span>
                </div>
                <div className="flex justify-between text-[18px] font-semibold text-[#1D1D1F] pt-2 border-t border-[#E7E2D8]">
                  <span>Total Paid (RAZORPAY)</span>
                  <span className="tabular-nums">
                    {formatMoney(confirmation.total, confirmation.currency)}
                  </span>
                </div>
              </div>

              <p className="text-[14px] text-[#57534E]">
                Gateway: {confirmation.gatewayLabel}
              </p>

              {!accessToken && (
                <div className="rounded-xl border border-white/65 bg-white/15 p-4 space-y-2">
                  <p className="font-semibold text-[#1D1D1F]">
                    View your order anytime
                  </p>
                  <p className="text-sm text-[#57534E]">
                    {accountsEnabled
                      ? `This order is linked to ${confirmation.address.email}. Open My Orders to track it and view past purchases.`
                      : 'Sign in with your checkout email once customer accounts are connected to view your order history and saved delivery details.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenAccount(confirmation.address.email)}
                    className="min-h-11 rounded-full liquid-glass-btn px-4 text-sm font-semibold text-[#1D1D1F] cursor-pointer"
                  >
                    Go to My Orders
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={handleCloseAfterConfirm}
                className="w-full min-h-[52px] rounded-full liquid-glass-btn text-[#1D1D1F] text-[17px] font-semibold cursor-pointer"
              >
                Continue Shopping
              </button>
            </div>
          )}
        </div>

        {/* Transparent Liquid Glass Checkout Footer */}
        {step !== 'confirmed' && cart.length > 0 && (
          <div className="shrink-0 p-5 bg-white/10 border-t border-white/55 space-y-3">
            <div className="space-y-1 text-[15px]">
              <div className="flex justify-between text-[#57534E]">
                <span>Subtotal</span>
                <span className="tabular-nums font-medium text-[#1D1D1F]">
                  {formatMoney(totals.subtotal, currency)}
                </span>
              </div>
              <div className="flex justify-between text-[#57534E]">
                <span>Insured Tracked Shipping</span>
                <span className="tabular-nums font-medium text-[#1D1D1F]">
                  {totals.shippingCost === 0
                    ? 'Free'
                    : formatMoney(totals.shippingCost, currency)}
                </span>
              </div>
              <div className="flex justify-between text-[18px] font-semibold text-[#1D1D1F] pt-1">
                <span>Total (Prepaid)</span>
                <span className="tabular-nums">
                  {formatMoney(totals.total, currency)}
                </span>
              </div>
            </div>

            {step === 'bag' && (
              <button
                type="button"
                onClick={() => {
                  if (!accessToken) {
                    onOpenAccount('');
                    return;
                  }
                  onStepChange(activeSaved ? 'payment' : 'address');
                }}
                className="w-full min-h-[52px] rounded-full liquid-glass-btn text-[#1D1D1F] text-[17px] font-semibold transition-all cursor-pointer"
              >
                {accessToken ? 'Proceed to Checkout' : 'Sign In to Checkout'}
              </button>
            )}

            {step === 'address' && (
              accessToken ? (
                <button
                  type="submit"
                  form="checkout-address-form"
                  className="w-full min-h-[52px] rounded-full liquid-glass-btn text-[#1D1D1F] text-[17px] font-semibold transition-all cursor-pointer"
                >
                  Save Address &amp; Continue
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenAccount(address.email)}
                  className="w-full min-h-[52px] rounded-full liquid-glass-btn text-[#1D1D1F] text-[17px] font-semibold transition-all cursor-pointer"
                >
                  Sign In to Continue
                </button>
              )
            )}

            {step === 'payment' && (
              isProcessingPayment ? (
                <InlineSkeletonLoader label="Opening secure Razorpay Checkout" />
              ) : (
                <button
                  type="button"
                  onClick={handlePlaceOrder}
                  className="w-full min-h-[52px] rounded-full liquid-glass-btn text-[#1D1D1F] text-[17px] font-semibold transition-all cursor-pointer"
                >
                  {!accessToken
                    ? 'Sign In to Pay'
                    : pendingPayment
                      ? 'Verify Previous Payment'
                      : `Pay with Razorpay — ${formatMoney(totals.total, currency)}`}
                </button>
              )
            )}

            <p className="flex items-center justify-center gap-1.5 text-[13px] text-[#57534E] text-center">
              <PixelShieldIcon className="w-4 h-4 text-[#1D1D1F] shrink-0" />
              <span>100% Prepaid · Insured Tracked Shipping · 7-Day Easy Returns</span>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
