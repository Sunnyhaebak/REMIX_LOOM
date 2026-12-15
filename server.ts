import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import dotenv from 'dotenv';
import { PRODUCTS } from './src/data/products';
import {
  calculateTotals,
  type CartItem,
  type CurrencyCode,
} from './src/utils/storeLogic';

dotenv.config({ path: ['.env.local', '.env'] });

const app = express();
const port = Number(process.env.PORT || 3000);
const distPath = path.resolve(process.cwd(), 'dist');
const isProduction =
  process.env.NODE_ENV === 'production' || process.argv.includes('--production');

app.use(express.json({ limit: '16kb' }));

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

app.post('/api/razorpay/orders', async (req: Request, res: Response) => {
  const credentials = getCredentials();
  if (!credentials) {
    res.status(503).json({ error: 'Razorpay is not configured. Add the API credentials on the server.' });
    return;
  }

  const body: unknown = req.body;
  if (!isRecord(body) || !Array.isArray(body.cart)) {
    res.status(400).json({ error: 'A valid cart is required to start checkout.' });
    return;
  }

  const currency = body.currency;
  if (currency !== 'INR' && currency !== 'USD' && currency !== 'EUR') {
    res.status(400).json({ error: 'The selected currency is not supported.' });
    return;
  }

  const cart: CartItem[] = [];
  const productIds = new Set<string>();
  for (const entry of body.cart) {
    if (
      !isRecord(entry) ||
      typeof entry.productId !== 'string' ||
      !Number.isInteger(entry.quantity) ||
      (entry.quantity as number) < 1 ||
      (entry.quantity as number) > 20 ||
      productIds.has(entry.productId) ||
      !PRODUCTS.some((product) => product.id === entry.productId)
    ) {
      res.status(400).json({ error: 'The cart contains an invalid product or quantity.' });
      return;
    }
    productIds.add(entry.productId);
    cart.push({ productId: entry.productId, quantity: entry.quantity as number });
  }

  if (cart.length === 0) {
    res.status(400).json({ error: 'Your cart is empty.' });
    return;
  }

  const totals = calculateTotals(cart, currency as CurrencyCode, PRODUCTS);
  const amount = Math.round(totals.total * 100);
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    res.status(400).json({ error: 'The order total is invalid.' });
    return;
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

    res.json({ keyId: credentials.keyId, order });
  } catch (error) {
    console.error('Razorpay order creation failed:', error);
    res.status(502).json({ error: 'Razorpay could not create the payment order. Please try again.' });
  }
});

app.post('/api/razorpay/verify', async (req: Request, res: Response) => {
  const credentials = getCredentials();
  if (!credentials) {
    res.status(503).json({ error: 'Razorpay is not configured. Add the API credentials on the server.' });
    return;
  }

  const body: unknown = req.body;
  if (
    !isRecord(body) ||
    typeof body.razorpay_order_id !== 'string' ||
    typeof body.razorpay_payment_id !== 'string' ||
    typeof body.razorpay_signature !== 'string' ||
    !/^[a-f\d]{64}$/i.test(body.razorpay_signature)
  ) {
    res.status(400).json({ error: 'Razorpay returned an invalid payment confirmation.' });
    return;
  }

  const orderId = body.razorpay_order_id;
  const paymentId = body.razorpay_payment_id;
  const signature = body.razorpay_signature;
  const expectedSignature = createHmac('sha256', credentials.keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest();
  const suppliedSignature = Buffer.from(signature, 'hex');

  if (
    suppliedSignature.length !== expectedSignature.length ||
    !timingSafeEqual(suppliedSignature, expectedSignature)
  ) {
    res.status(400).json({ error: 'Payment signature verification failed.' });
    return;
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
      res.status(400).json({ error: 'The payment does not match this order.' });
      return;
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
      res.status(retryable ? 402 : 409).json({
        error: retryable
          ? 'The payment failed. You can try another payment method.'
          : 'The payment is still processing. Verify it again before starting another checkout.',
        retryable,
      });
      return;
    }

    if (
      verifiedPayment.id !== paymentId ||
      verifiedPayment.order_id !== orderId ||
      verifiedPayment.amount !== order.amount ||
      verifiedPayment.currency !== order.currency
    ) {
      res.status(400).json({ error: 'The captured payment does not match this order.' });
      return;
    }

    res.json({
      verified: true,
      paymentId: verifiedPayment.id,
      amount: verifiedPayment.amount,
      currency: verifiedPayment.currency,
    });
  } catch (error) {
    console.error('Razorpay payment verification failed:', error);
    res.status(502).json({ error: 'Razorpay could not verify the payment. Please contact support before retrying.' });
  }
});

async function startServer(): Promise<void> {
  if (isProduction) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);
    app.get('*', async (req, res, next) => {
      try {
        const template = readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf-8');
        const html = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (error) {
        vite.ssrFixStacktrace(error as Error);
        next(error);
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Storefront listening on http://localhost:${port}`);
  });
}

startServer().catch((error: unknown) => {
  console.error('Unable to start the storefront server:', error);
  process.exitCode = 1;
});
