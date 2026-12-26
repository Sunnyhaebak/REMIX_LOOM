import { Product, PRODUCTS } from '../data/products.js';

export type CurrencyCode = 'USD' | 'INR' | 'EUR';
export type ProductFilter =
  | 'all'
  | 'pants'
  | 'shirts'
  | 'jackets'
  | 'totes'
  | 'shoes';
export type CheckoutStep = 'bag' | 'address' | 'payment' | 'confirmed';
export type PaymentMethodId = 'upi' | 'card' | 'apple_google_pay' | 'paypal' | 'razorpay';
export type AddressTag = 'Home' | 'Work' | 'Other';

export interface CartItem {
  productId: string;
  quantity: number;
  size?: string;
}

export interface ShippingAddress {
  fullName: string;
  email: string;
  phone: string;
  street: string;
  city: string;
  postalCode: string;
  country: string;
}

export interface SavedAddress {
  id: string;
  label: AddressTag;
  address: ShippingAddress;
}

export interface AddressValidationErrors {
  fullName?: string;
  email?: string;
  phone?: string;
  street?: string;
  city?: string;
  postalCode?: string;
  country?: string;
}

export interface OrderConfirmation {
  orderNumber: string;
  placedAtIso: string;
  currency: CurrencyCode;
  items: Array<{
    productId: string;
    name: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
    size?: string;
    sizeLabel?: string;
  }>;
  subtotal: number;
  shippingCost: number;
  total: number;
  address: ShippingAddress;
  paymentMethod: PaymentMethodId;
  gatewayLabel: string;
  trackingCode: string;
}

const CURRENCY_CONFIG: Record<
  CurrencyCode,
  { symbol: string; freeShippingThreshold: number; flatShipping: number; locale: string }
> = {
  USD: { symbol: '$', freeShippingThreshold: 75, flatShipping: 8, locale: 'en-US' },
  INR: { symbol: '₹', freeShippingThreshold: 2500, flatShipping: 120, locale: 'en-IN' },
  EUR: { symbol: '€', freeShippingThreshold: 70, flatShipping: 7, locale: 'en-IE' },
};

export function getUnitPrice(product: Product, currency: CurrencyCode): number {
  switch (currency) {
    case 'INR':
      return product.priceInr;
    case 'EUR':
      return product.priceEur;
    case 'USD':
    default:
      return product.priceUsd;
  }
}

export function getProductSizeLabel(product: Product): 'Waist' | 'Size' {
  return product.line === 'pants' ? 'Waist' : 'Size';
}

function roundMoney(amount: number): number {
  return Math.round(amount * 100) / 100;
}

export function formatMoney(amount: number, currency: CurrencyCode): string {
  const cfg = CURRENCY_CONFIG[currency];
  const rounded = roundMoney(amount);
  const hasCents = !Number.isInteger(rounded);
  return `${cfg.symbol}${rounded.toLocaleString(cfg.locale, {
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export function filterCatalogProducts(
  products: Product[],
  filter: ProductFilter
): Product[] {
  switch (filter) {
    case 'shirts':
      return products.filter((product) => product.line === 'tee');
    case 'jackets':
      return products.filter((product) => product.line === 'jacket');
    case 'totes':
      return products.filter(
        (product) =>
          product.line === 'canvas' ||
          product.line === 'microsuede' ||
          product.line === 'pixel'
      );
    case 'pants':
      return products.filter((product) => product.line === 'pants');
    case 'shoes':
      return [];
    case 'all':
    default:
      return products.filter(
        (product) =>
          product.line === 'pants' ||
          product.line === 'tee' ||
          product.line === 'jacket'
      );
  }
}

export function addToCart(
  cart: CartItem[],
  productId: string,
  qty = 1,
  size?: string
): CartItem[] {
  const safeQty = Math.max(1, Math.floor(qty));
  const existing = cart.find((item) => item.productId === productId && item.size === size);
  if (existing) {
    return cart.map((item) =>
      item.productId === productId && item.size === size
        ? { ...item, quantity: Math.min(20, item.quantity + safeQty) }
        : item
    );
  }
  return [...cart, { productId, quantity: Math.min(20, safeQty), ...(size ? { size } : {}) }];
}

export function updateCartQuantity(
  cart: CartItem[],
  productId: string,
  nextQty: number,
  size?: string
): CartItem[] {
  if (nextQty <= 0) {
    return cart.filter((item) => item.productId !== productId || item.size !== size);
  }
  return cart.map((item) =>
    item.productId === productId && item.size === size
      ? { ...item, quantity: Math.min(20, nextQty) }
      : item
  );
}

export function getCartCount(cart: CartItem[]): number {
  return cart.reduce((sum, item) => sum + item.quantity, 0);
}

export function calculateTotals(
  cart: CartItem[],
  currency: CurrencyCode,
  catalog: Product[] = PRODUCTS
): {
  subtotal: number;
  shippingCost: number;
  total: number;
  freeShippingRemaining: number;
  qualifiesFreeShipping: boolean;
} {
  const cfg = CURRENCY_CONFIG[currency];
  let subtotal = 0;

  for (const item of cart) {
    const product = catalog.find((p) => p.id === item.productId);
    if (product) {
      subtotal += getUnitPrice(product, currency) * item.quantity;
    }
  }

  if (subtotal === 0) {
    return {
      subtotal: 0,
      shippingCost: 0,
      total: 0,
      freeShippingRemaining: cfg.freeShippingThreshold,
      qualifiesFreeShipping: false,
    };
  }

  subtotal = roundMoney(subtotal);
  const qualifiesFreeShipping = subtotal >= cfg.freeShippingThreshold;
  const shippingCost = qualifiesFreeShipping ? 0 : cfg.flatShipping;
  const freeShippingRemaining = roundMoney(
    Math.max(0, cfg.freeShippingThreshold - subtotal)
  );

  return {
    subtotal,
    shippingCost,
    total: roundMoney(subtotal + shippingCost),
    freeShippingRemaining,
    qualifiesFreeShipping,
  };
}

export function validateShippingAddress(address: ShippingAddress): AddressValidationErrors {
  const errors: AddressValidationErrors = {};

  if (!address.fullName.trim() || address.fullName.trim().length < 2) {
    errors.fullName = 'Please enter the recipient’s full name.';
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailPattern.test(address.email.trim())) {
    errors.email = 'Please enter a valid email address for order tracking.';
  }

  const digits = address.phone.replace(/\D/g, '');
  if (digits.length < 7) {
    errors.phone = 'Please enter a valid mobile number for WhatsApp tracking.';
  }

  if (!address.street.trim() || address.street.trim().length < 5) {
    errors.street = 'Please enter a complete street address and apartment or house number.';
  }

  if (!address.city.trim() || address.city.trim().length < 2) {
    errors.city = 'Please enter your city or town.';
  }

  if (!address.postalCode.trim() || address.postalCode.trim().length < 3) {
    errors.postalCode = 'Please enter a valid postal or PIN code.';
  }

  if (!address.country.trim()) {
    errors.country = 'Please select a destination country.';
  }

  return errors;
}

export function hasValidationErrors(errors: AddressValidationErrors): boolean {
  return Object.keys(errors).length > 0;
}

export function getPaymentGatewayLabel(
  _method: PaymentMethodId,
  _currency: CurrencyCode
): string {
  return 'Razorpay Secure Checkout';
}

export function buildOrderConfirmation(params: {
  cart: CartItem[];
  currency: CurrencyCode;
  address: ShippingAddress;
  paymentMethod: PaymentMethodId;
  catalog?: Product[];
  seed?: number;
}): OrderConfirmation {
  const catalog = params.catalog ?? PRODUCTS;
  const totals = calculateTotals(params.cart, params.currency, catalog);
  const items = params.cart
    .map((item) => {
      const product = catalog.find((p) => p.id === item.productId);
      if (!product) return null;
      const unitPrice = getUnitPrice(product, params.currency);
      return {
        productId: product.id,
        name: product.name,
        quantity: item.quantity,
        unitPrice,
        lineTotal: unitPrice * item.quantity,
        ...(item.size
          ? { size: item.size, sizeLabel: getProductSizeLabel(product) }
          : {}),
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  const codeSuffix = params.seed !== undefined ? params.seed : Math.floor(1000 + Math.random() * 9000);

  return {
    orderNumber: `LR-${codeSuffix}`,
    placedAtIso: new Date().toISOString(),
    currency: params.currency,
    items,
    subtotal: totals.subtotal,
    shippingCost: totals.shippingCost,
    total: totals.total,
    address: { ...params.address },
    paymentMethod: params.paymentMethod,
    gatewayLabel: getPaymentGatewayLabel(params.paymentMethod, params.currency),
    trackingCode: `TRK-${codeSuffix}IN`,
  };
}

export interface CustomerSession {
  id: string;
  email: string;
  name: string;
}

export type CustomerAuthMode = 'signin' | 'signup';

export interface CustomerLoginErrors {
  email?: string;
  name?: string;
  password?: string;
  confirmPassword?: string;
}

export function validateCustomerLogin(input: {
  email: string;
  name: string;
}): CustomerLoginErrors {
  const errors: CustomerLoginErrors = {};
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailPattern.test(input.email.trim())) {
    errors.email = 'Please enter the email address used for your order.';
  }
  if (!input.name.trim() || input.name.trim().length < 2) {
    errors.name = 'Please enter your full name.';
  }
  return errors;
}

export function validateCustomerPasswordAuth(input: {
  mode: CustomerAuthMode;
  email: string;
  name?: string;
  password: string;
  confirmPassword?: string;
}): CustomerLoginErrors {
  const errors: CustomerLoginErrors = {};
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailPattern.test(input.email.trim())) {
    errors.email = 'Please enter a valid email address.';
  }
  if (input.password.length < 6) {
    errors.password = 'Password must be at least 6 characters.';
  }
  if (input.mode === 'signup') {
    const trimmedName = (input.name ?? '').trim();
    if (trimmedName.length > 0 && trimmedName.length < 2) {
      errors.name = 'Please enter at least 2 characters for your name.';
    }
    if (!input.confirmPassword || input.confirmPassword !== input.password) {
      errors.confirmPassword = 'Passwords do not match.';
    }
  }
  return errors;
}

export function getNextShowcaseIndex(
  current: number,
  direction: 'prev' | 'next',
  total: number
): number {
  if (total <= 0) return 0;
  if (direction === 'next') {
    return (current + 1) % total;
  }
  return (current - 1 + total) % total;
}

export function filterCustomerOrders(
  orders: OrderConfirmation[],
  customerEmail: string
): OrderConfirmation[] {
  const normalized = customerEmail.trim().toLowerCase();
  if (!normalized) return [];
  return orders.filter(
    (order) => order.address.email.trim().toLowerCase() === normalized
  );
}

export const SEED_ORDERS: OrderConfirmation[] = [
  {
    orderNumber: 'LR-2048',
    placedAtIso: '2026-12-02T09:30:00.000Z',
    currency: 'USD',
    items: [
      {
        productId: 'quiet-morning-canvas',
        name: 'Quiet Morning Canvas Tote',
        quantity: 1,
        unitPrice: 38,
        lineTotal: 38,
      },
      {
        productId: 'zia-microsuede-sand',
        name: 'Zia Microsuede Tote — Warm Sand',
        quantity: 1,
        unitPrice: 68,
        lineTotal: 68,
      },
    ],
    subtotal: 106,
    shippingCost: 0,
    total: 106,
    address: {
      fullName: 'Meera Nair',
      email: 'meera@example.com',
      phone: '+91 98765 43210',
      street: '42 Indiranagar 100 Feet Road',
      city: 'Bengaluru',
      postalCode: '560038',
      country: 'India',
    },
    paymentMethod: 'card',
    gatewayLabel: 'Razorpay Secure Checkout',
    trackingCode: 'TRK-2048IN',
  },
];

export const SEED_SAVED_ADDRESSES: SavedAddress[] = [
  {
    id: 'addr-home',
    label: 'Home',
    address: {
      fullName: 'Meera Nair',
      email: 'meera@example.com',
      phone: '+91 98765 43210',
      street: '42 Indiranagar 100 Feet Road',
      city: 'Bengaluru',
      postalCode: '560038',
      country: 'India',
    },
  },
  {
    id: 'addr-work',
    label: 'Work',
    address: {
      fullName: 'Meera Nair',
      email: 'meera@example.com',
      phone: '+91 98765 43210',
      street: 'Level 6, Prestige Trade Tower, Palace Rd',
      city: 'Bengaluru',
      postalCode: '560001',
      country: 'India',
    },
  },
  {
    id: 'addr-other',
    label: 'Other',
    address: {
      fullName: 'Meera Nair',
      email: 'meera@example.com',
      phone: '+91 98765 43210',
      street: '18 Lavelle Road, Shanthala Nagar',
      city: 'Bengaluru',
      postalCode: '560001',
      country: 'India',
    },
  },
];

export function upsertSavedAddress(
  list: SavedAddress[],
  label: AddressTag,
  address: ShippingAddress
): { list: SavedAddress[]; selectedId: string } {
  const existing = list.find((entry) => entry.label === label);
  if (existing) {
    return {
      list: list.map((entry) =>
        entry.id === existing.id ? { ...entry, address: { ...address } } : entry
      ),
      selectedId: existing.id,
    };
  }
  const nextId = `addr-${label.toLowerCase()}-${Date.now()}`;
  return {
    list: [...list, { id: nextId, label, address: { ...address } }],
    selectedId: nextId,
  };
}

