import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { PRODUCTS } from '../data/products.js';
import {
  calculateTotals,
  type CartItem,
  type CurrencyCode,
} from './storeLogic.js';

export interface ApiResult {
  status: number;
  body: Record<string, unknown>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function getCredentials(): { keyId: string; keySecret: string } | null {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  return keyId && keySecret ? { keyId, keySecret } : null;
}

async function razorpayRequest<T>(
  endpoint: string,
  credentials: { keyId: string; keySecret: string },
  init?: RequestInit
): Promise<T> {
  const response = await fetch(`https://api.razorpay.com/v1${endpoint}`, {
    ...init,
    headers: {
      Authorization: `Basic ${Buffer.from(`${credentials.keyId}:${credentials.keySecret}`).toString('base64')}`,
      'Content-Type': 'application/json',
      ...init?.headers,
    },
  });
  const result = await response.json() as T & {
    error?: { description?: string };
  };

  if (!response.ok) {
    throw new Error(result.error?.description || `Razorpay returned HTTP ${response.status}`);
  }
  return result;
}

export async function createRazorpayOrder(body: unknown): Promise<ApiResult> {
  const credentials = getCredentials();
  if (!credentials) {
    return {
      status: 503,
      body: { error: 'Razorpay is not configured. Add the API credentials on the server.' },
    };
  }

  if (!isRecord(body) || !Array.isArray(body.cart)) {
    return { status: 400, body: { error: 'A valid cart is required to start checkout.' } };
  }

  const currency = body.currency;
  if (currency !== 'INR' && currency !== 'USD' && currency !== 'EUR') {
    return { status: 400, body: { error: 'The selected currency is not supported.' } };
  }

  const cart: CartItem[] = [];
  const productIds = new Set<string>();
  for (const entry of body.cart) {
    if (
      !isRecord(entry) ||
      typeof entry.productId !== 'string' ||
      typeof entry.quantity !== 'number' ||
      !Number.isInteger(entry.quantity) ||
      entry.quantity < 1 ||
      entry.quantity > 20 ||
      productIds.has(entry.productId) ||
      !PRODUCTS.some((product) => product.id === entry.productId)
    ) {
      return {
        status: 400,
        body: { error: 'The cart contains an invalid product or quantity.' },
      };
    }
    productIds.add(entry.productId);
    cart.push({ productId: entry.productId, quantity: entry.quantity });
  }

  if (cart.length === 0) {
    return { status: 400, body: { error: 'Your cart is empty.' } };
  }

  const totals = calculateTotals(cart, currency as CurrencyCode, PRODUCTS);
  const amount = Math.round(totals.total * 100);
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    return { status: 400, body: { error: 'The order total is invalid.' } };
  }

  try {
    const order = await razorpayRequest<{
      id: string;
      amount: number;
      currency: CurrencyCode;
    }>('/orders', credentials, {
      method: 'POST',
      body: JSON.stringify({
        amount,
        currency,
        receipt: `mc_${Date.now()}_${randomBytes(4).toString('hex')}`,
        notes: { store: 'MEIN CRAFTR' },
      }),
    });

    return { status: 200, body: { keyId: credentials.keyId, order } };
  } catch (error) {
    console.error('Razorpay order creation failed:', error);
    return {
      status: 502,
      body: { error: 'Razorpay could not create the payment order. Please try again.' },
    };
  }
}

export async function verifyRazorpayPayment(body: unknown): Promise<ApiResult> {
  const credentials = getCredentials();
  if (!credentials) {
    return {
      status: 503,
      body: { error: 'Razorpay is not configured. Add the API credentials on the server.' },
    };
  }

  if (
    !isRecord(body) ||
    typeof body.razorpay_order_id !== 'string' ||
    typeof body.razorpay_payment_id !== 'string' ||
    typeof body.razorpay_signature !== 'string' ||
    !/^[a-f\d]{64}$/i.test(body.razorpay_signature)
  ) {
    return {
      status: 400,
      body: { error: 'Razorpay returned an invalid payment confirmation.' },
    };
  }

  const orderId = body.razorpay_order_id;
  const paymentId = body.razorpay_payment_id;
  const expectedSignature = createHmac('sha256', credentials.keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest();
  const suppliedSignature = Buffer.from(body.razorpay_signature, 'hex');

  if (
    suppliedSignature.length !== expectedSignature.length ||
    !timingSafeEqual(suppliedSignature, expectedSignature)
  ) {
    return { status: 400, body: { error: 'Payment signature verification failed.' } };
  }

  try {
    const [order, payment] = await Promise.all([
      razorpayRequest<{
        id: string;
        amount: number;
        currency: string;
      }>(`/orders/${encodeURIComponent(orderId)}`, credentials),
      razorpayRequest<{
        id: string;
        order_id: string;
        amount: number;
        currency: string;
        status: string;
      }>(`/payments/${encodeURIComponent(paymentId)}`, credentials),
    ]);

    if (
      order.id !== orderId ||
      payment.id !== paymentId ||
      payment.order_id !== order.id ||
      payment.amount !== order.amount ||
      payment.currency !== order.currency
    ) {
      return { status: 400, body: { error: 'The payment does not match this order.' } };
    }

    let verifiedPayment = payment;
    if (payment.status === 'authorized') {
      verifiedPayment = await razorpayRequest<typeof payment>(
        `/payments/${encodeURIComponent(paymentId)}/capture`,
        credentials,
        {
          method: 'POST',
          body: JSON.stringify({ amount: payment.amount, currency: payment.currency }),
        }
      );
    }

    if (verifiedPayment.status !== 'captured') {
      const retryable = verifiedPayment.status === 'failed';
      return {
        status: retryable ? 402 : 409,
        body: {
          error: retryable
            ? 'The payment failed. You can try another payment method.'
            : 'The payment is still processing. Verify it again before starting another checkout.',
          retryable,
        },
      };
    }

    if (
      verifiedPayment.id !== paymentId ||
      verifiedPayment.order_id !== orderId ||
      verifiedPayment.amount !== order.amount ||
      verifiedPayment.currency !== order.currency
    ) {
      return { status: 400, body: { error: 'The captured payment does not match this order.' } };
    }

    return {
      status: 200,
      body: {
        verified: true,
        paymentId: verifiedPayment.id,
        amount: verifiedPayment.amount,
        currency: verifiedPayment.currency,
      },
    };
  } catch (error) {
    console.error('Razorpay payment verification failed:', error);
    return {
      status: 502,
      body: { error: 'Razorpay could not verify the payment. Please contact support before retrying.' },
    };
  }
}
