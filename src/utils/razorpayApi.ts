import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { getServerCatalog } from './serverCatalog.js';
import {
  buildOrderConfirmation,
  calculateTotals,
  hasValidationErrors,
  type CartItem,
  type CurrencyCode,
  type OrderConfirmation,
  type ShippingAddress,
  validateShippingAddress,
} from './storeLogic.js';
import type { QueryResultRow } from 'pg';
import { getStoreDatabasePool } from './storeDatabase.js';
import { getSupabaseAuthClient } from './supabaseAuthServer.js';
import { notifyAdminsOfPaidOrder } from '../features/orders/adminOrderNotifications.js';

export interface ApiResult {
  status: number;
  body: Record<string, unknown>;
}

interface StoredOrder extends QueryResultRow {
  id: string;
  amount_minor: number;
  currency: CurrencyCode;
  order_data: unknown;
  payment_status: string;
  razorpay_payment_id: string | null;
}

interface RazorpayPayment {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function getShippingAddress(value: unknown): ShippingAddress | null {
  if (!isRecord(value)) return null;
  if (
    typeof value.fullName !== 'string' ||
    typeof value.email !== 'string' ||
    typeof value.phone !== 'string' ||
    typeof value.street !== 'string' ||
    typeof value.city !== 'string' ||
    typeof value.postalCode !== 'string' ||
    typeof value.country !== 'string'
  ) {
    return null;
  }

  const address: ShippingAddress = {
    fullName: value.fullName.trim(),
    email: value.email.trim(),
    phone: value.phone.trim(),
    street: value.street.trim(),
    city: value.city.trim(),
    postalCode: value.postalCode.trim(),
    country: value.country.trim(),
  };
  return hasValidationErrors(validateShippingAddress(address)) ? null : address;
}

function isOrderConfirmation(value: unknown): value is OrderConfirmation {
  return isRecord(value) &&
    typeof value.orderNumber === 'string' &&
    typeof value.placedAtIso === 'string' &&
    (value.currency === 'INR' || value.currency === 'USD' || value.currency === 'EUR') &&
    Array.isArray(value.items) &&
    value.items.every((item) =>
      isRecord(item) &&
      typeof item.productId === 'string' &&
      typeof item.name === 'string' &&
      typeof item.quantity === 'number' &&
      Number.isInteger(item.quantity) &&
      typeof item.unitPrice === 'number' &&
      typeof item.lineTotal === 'number' &&
      (item.size === undefined || typeof item.size === 'string') &&
      (item.sizeLabel === undefined || typeof item.sizeLabel === 'string')
    ) &&
    typeof value.subtotal === 'number' &&
    typeof value.shippingCost === 'number' &&
    typeof value.total === 'number' &&
    isRecord(value.address) &&
    typeof value.paymentMethod === 'string' &&
    typeof value.gatewayLabel === 'string' &&
    typeof value.trackingCode === 'string';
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

export async function createRazorpayOrder(
  body: unknown,
  authorization?: string
): Promise<ApiResult> {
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

  const catalog = await getServerCatalog();
  const cart: CartItem[] = [];
  const cartLines = new Set<string>();
  for (const entry of body.cart) {
    if (
      !isRecord(entry) ||
      typeof entry.productId !== 'string' ||
      typeof entry.quantity !== 'number' ||
      !Number.isInteger(entry.quantity) ||
      entry.quantity < 1 ||
      entry.quantity > 20 ||
      (entry.size !== undefined &&
        (typeof entry.size !== 'string' || !entry.size.trim() || entry.size.length > 80))
    ) {
      return {
        status: 400,
        body: { error: 'The cart contains an invalid product or quantity.' },
      };
    }
    const product = catalog.find((item) => item.id === entry.productId);
    if (!product) {
      return {
        status: 400,
        body: { error: 'The cart contains an invalid product or quantity.' },
      };
    }
    const size = typeof entry.size === 'string' ? entry.size.trim() : undefined;
    const lineKey = `${entry.productId}\u0000${size ?? ''}`;
    if (cartLines.has(lineKey)) {
      return { status: 400, body: { error: 'The cart contains a duplicate product option.' } };
    }
    if (product.isApparel) {
      const sizeOption = product.sizeOptions?.find((option) => option.label === size);
      if (!sizeOption || !sizeOption.isAvailable) {
        return {
          status: 400,
          body: { error: 'Choose an available size for each apparel item.' },
        };
      }
    } else if (size !== undefined) {
      return {
        status: 400,
        body: { error: 'A size option was submitted for an item that has no sizes.' },
      };
    }
    cartLines.add(lineKey);
    cart.push({ productId: entry.productId, quantity: entry.quantity, ...(size ? { size } : {}) });
  }

  if (cart.length === 0) {
    return { status: 400, body: { error: 'Your cart is empty.' } };
  }

  const address = getShippingAddress(body.address);
  if (!address) {
    return { status: 400, body: { error: 'A valid shipping address is required.' } };
  }

  const totals = calculateTotals(cart, currency as CurrencyCode, catalog);
  const amount = Math.round(totals.total * 100);
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    return { status: 400, body: { error: 'The order total is invalid.' } };
  }

  if (!authorization) {
    return {
      status: 401,
      body: { error: 'Please sign in or create an account before placing an order.' },
    };
  }

  const bearerToken = /^Bearer\s+(.+)$/i.exec(authorization)?.[1];
  if (!bearerToken) {
    return { status: 401, body: { error: 'The customer session is invalid. Sign in again.' } };
  }

  const database = getStoreDatabasePool();
  if (!database) {
    return {
      status: 503,
      body: { error: 'DATABASE_URL is not configured. Checkout is temporarily unavailable.' },
    };
  }

  const supabaseAuth = getSupabaseAuthClient();
  if (!supabaseAuth) {
    return {
      status: 503,
      body: { error: 'Supabase Auth server configuration is missing.' },
    };
  }

  let customerUserId: string;
  try {
    const { data, error } = await supabaseAuth.auth.getUser(bearerToken);
    if (error || !data.user?.email) {
      return { status: 401, body: { error: 'Sign in again before completing checkout.' } };
    }
    if (data.user.email.trim().toLowerCase() !== address.email.trim().toLowerCase()) {
      return {
        status: 400,
        body: { error: 'Use your sign-in email as the checkout email.' },
      };
    }
    customerUserId = data.user.id;
  } catch (error) {
    console.error('Supabase customer session lookup failed:', error);
    return { status: 503, body: { error: 'Customer authentication is temporarily unavailable.' } };
  }

  const orderData = buildOrderConfirmation({
    cart,
    currency,
    address,
    paymentMethod: 'razorpay',
    catalog,
  });
  const orderSuffix = randomBytes(4).toString('hex').toUpperCase();
  orderData.orderNumber = `LR-${Date.now().toString(36).toUpperCase()}-${orderSuffix}`;
  orderData.trackingCode = 'Pending';
  const receipt = `mc_${Date.now()}_${randomBytes(8).toString('hex')}`;

  let order: { id: string; amount: number; currency: CurrencyCode };
  try {
    order = await razorpayRequest<{
      id: string;
      amount: number;
      currency: CurrencyCode;
    }>('/orders', credentials, {
      method: 'POST',
      body: JSON.stringify({
        amount,
        currency,
        receipt,
        notes: { store: 'MEIN CRAFTR', order_number: orderData.orderNumber },
      }),
    });
  } catch (error) {
    console.error('Razorpay order creation failed:', error);
    return {
      status: 502,
      body: { error: 'Razorpay could not create the payment order. Please try again.' },
    };
  }

  if (order.amount !== amount || order.currency !== currency || !order.id) {
    return { status: 502, body: { error: 'Razorpay returned an invalid payment order.' } };
  }

  try {
    await database.query(
      `insert into public.store_orders (
        order_number,
        customer_user_id,
        customer_email,
        customer_name,
        shipping_address,
        order_data,
        currency,
        amount_minor,
        payment_status,
        razorpay_order_id,
        tracking_code
      ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        orderData.orderNumber,
        customerUserId,
        address.email.trim().toLowerCase(),
        address.fullName,
        address,
        orderData,
        currency,
        amount,
        'pending',
        order.id,
        orderData.trackingCode,
      ]
    );
  } catch (error) {
    console.error(
      'Pending order persistence failed:',
      error instanceof Error ? error.message : 'Unknown database error.'
    );
    return {
      status: 503,
      body: { error: 'The order could not be saved, so payment checkout was not started.' },
    };
  }

  return { status: 200, body: { keyId: credentials.keyId, order, orderData } };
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

  const database = getStoreDatabasePool();
  if (!database) {
    return {
      status: 503,
      body: { error: 'DATABASE_URL is not configured. Payment verification is unavailable.' },
    };
  }

  let savedOrder: StoredOrder | null;
  try {
    const { rows } = await database.query<StoredOrder>(
      `select id, amount_minor, currency, order_data, payment_status, razorpay_payment_id
       from public.store_orders
       where razorpay_order_id = $1
       limit 1`,
      [orderId]
    );
    savedOrder = rows[0] ?? null;
  } catch (error) {
    console.error(
      'Stored order lookup failed:',
      error instanceof Error ? error.message : 'Unknown database error.'
    );
    return { status: 503, body: { error: 'The order record is temporarily unavailable.' } };
  }
  if (!savedOrder) {
    return { status: 404, body: { error: 'This checkout order could not be found.' } };
  }
  if (!isOrderConfirmation(savedOrder.order_data)) {
    console.error('Stored order data is invalid.');
    return { status: 500, body: { error: 'The stored order record is invalid. Contact support.' } };
  }
  const orderData = savedOrder.order_data;
  if (
    savedOrder.payment_status === 'paid' &&
    savedOrder.razorpay_payment_id === paymentId
  ) {
    const notification = await notifyAdminsOfPaidOrder(savedOrder.id);
    return {
      status: 200,
      body: {
        verified: true,
        paymentId,
        amount: savedOrder.amount_minor,
        currency: savedOrder.currency,
        orderData,
        adminNotificationStatus: notification.status,
      },
    };
  }
  if (savedOrder.payment_status !== 'pending') {
    return { status: 409, body: { error: 'This order cannot accept another payment.' } };
  }

  let verifiedPayment: RazorpayPayment;
  try {
    const [order, payment] = await Promise.all([
      razorpayRequest<{
        id: string;
        amount: number;
        currency: string;
      }>(`/orders/${encodeURIComponent(orderId)}`, credentials),
      razorpayRequest<RazorpayPayment>(
        `/payments/${encodeURIComponent(paymentId)}`,
        credentials
      ),
    ]);

    if (
      order.id !== orderId ||
      payment.id !== paymentId ||
      payment.order_id !== order.id ||
      payment.amount !== order.amount ||
      payment.currency !== order.currency ||
      order.amount !== savedOrder.amount_minor ||
      order.currency !== savedOrder.currency ||
      Math.round(orderData.total * 100) !== order.amount ||
      orderData.currency !== order.currency
    ) {
      return { status: 400, body: { error: 'The payment does not match this order.' } };
    }

    verifiedPayment = payment;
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
  } catch (error) {
    console.error('Razorpay payment verification failed:', error);
    return {
      status: 502,
      body: { error: 'Razorpay could not verify the payment. Please contact support before retrying.' },
    };
  }

  let updateErrorMessage: string | undefined;
  let updatedOrder: { order_data: unknown } | null = null;
  try {
    const { rows } = await database.query<{ order_data: unknown } & QueryResultRow>(
      `update public.store_orders
       set payment_status = 'paid',
           razorpay_payment_id = $1,
           paid_at = now()
       where id = $2
         and payment_status = 'pending'
       returning order_data`,
      [paymentId, savedOrder.id]
    );
    if (!rows[0]) {
      updateErrorMessage = 'No pending order was updated.';
    } else {
      updatedOrder = rows[0];
    }
  } catch (error) {
    updateErrorMessage =
      error instanceof Error ? error.message : 'Unknown database error.';
  }

  if (!updatedOrder) {
    try {
      const { rows } = await database.query<
        { payment_status: string; razorpay_payment_id: string | null } & QueryResultRow
      >(
        `select payment_status, razorpay_payment_id
         from public.store_orders
         where id = $1
         limit 1`,
        [savedOrder.id]
      );
      const retryOrder = rows[0];
      if (
        retryOrder?.payment_status === 'paid' &&
        retryOrder.razorpay_payment_id === paymentId
      ) {
        const notification = await notifyAdminsOfPaidOrder(savedOrder.id);
        return {
          status: 200,
          body: {
            verified: true,
            paymentId,
            amount: verifiedPayment.amount,
            currency: verifiedPayment.currency,
            orderData,
            adminNotificationStatus: notification.status,
          },
        };
      }
    } catch (error) {
      updateErrorMessage =
        error instanceof Error ? error.message : updateErrorMessage;
    }
    console.error('Paid order persistence failed:', updateErrorMessage);
    return {
      status: 503,
      body: {
        error: 'Payment was captured but the order could not be confirmed. Verify this same payment again; do not pay a second time.',
      },
    };
  }

  if (!isOrderConfirmation(updatedOrder.order_data)) {
    console.error('Updated order data is invalid.');
    return { status: 500, body: { error: 'The confirmed order record is invalid. Contact support.' } };
  }

  const notification = await notifyAdminsOfPaidOrder(savedOrder.id);
  return {
    status: 200,
    body: {
      verified: true,
      paymentId: verifiedPayment.id,
      amount: verifiedPayment.amount,
      currency: verifiedPayment.currency,
      orderData: updatedOrder.order_data,
      adminNotificationStatus: notification.status,
    },
  };
}

function getWebhookSecret(): string | null {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  return secret ? secret : null;
}

export async function handleRazorpayWebhook(
  rawBody: Buffer | string,
  signature: string | undefined
): Promise<ApiResult> {
  const webhookSecret = getWebhookSecret();
  if (!webhookSecret) {
    return {
      status: 503,
      body: { error: 'RAZORPAY_WEBHOOK_SECRET is not configured on the server.' },
    };
  }

  const normalizedSignature = signature?.trim();
  if (!normalizedSignature || !/^[a-f\d]{64}$/i.test(normalizedSignature)) {
    return { status: 400, body: { error: 'Invalid webhook signature.' } };
  }

  const payloadBuffer = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(rawBody, 'utf8');
  const expectedSignature = createHmac('sha256', webhookSecret)
    .update(payloadBuffer)
    .digest('hex');
  const expectedBuffer = Buffer.from(expectedSignature, 'hex');
  const actualBuffer = Buffer.from(normalizedSignature, 'hex');
  if (
    expectedBuffer.length !== actualBuffer.length ||
    !timingSafeEqual(expectedBuffer, actualBuffer)
  ) {
    return { status: 400, body: { error: 'Webhook signature verification failed.' } };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(payloadBuffer.toString('utf8'));
  } catch {
    return { status: 400, body: { error: 'Webhook body must be valid JSON.' } };
  }

  if (!isRecord(parsed) || typeof parsed.event !== 'string') {
    return { status: 400, body: { error: 'Invalid webhook payload.' } };
  }

  if (parsed.event !== 'payment.captured' && parsed.event !== 'order.paid') {
    return { status: 200, body: { received: true, ignored: true } };
  }

  const paymentEntity =
    isRecord(parsed.payload) &&
    isRecord(parsed.payload.payment) &&
    isRecord(parsed.payload.payment.entity)
      ? parsed.payload.payment.entity
      : null;

  if (
    !paymentEntity ||
    typeof paymentEntity.id !== 'string' ||
    typeof paymentEntity.order_id !== 'string' ||
    typeof paymentEntity.amount !== 'number' ||
    !Number.isSafeInteger(paymentEntity.amount) ||
    typeof paymentEntity.currency !== 'string'
  ) {
    return { status: 400, body: { error: 'Webhook payment entity is incomplete.' } };
  }

  const database = getStoreDatabasePool();
  if (!database) {
    return {
      status: 503,
      body: { error: 'DATABASE_URL is not configured. Webhook could not be processed.' },
    };
  }

  const existingResult = await database.query<StoredOrder>(
    `select id, amount_minor, currency, order_data, payment_status, razorpay_payment_id
     from public.store_orders
     where razorpay_order_id = $1
     limit 1`,
    [paymentEntity.order_id]
  );
  const savedOrder = existingResult.rows[0];
  if (!savedOrder) {
    return { status: 200, body: { received: true, matched: false } };
  }

  if (
    savedOrder.amount_minor !== paymentEntity.amount ||
    savedOrder.currency !== paymentEntity.currency
  ) {
    console.error('Razorpay webhook amount/currency mismatch for order:', savedOrder.id);
    return { status: 400, body: { error: 'Webhook payment does not match the stored order.' } };
  }

  if (savedOrder.payment_status === 'paid') {
    if (savedOrder.razorpay_payment_id === paymentEntity.id) {
      await notifyAdminsOfPaidOrder(savedOrder.id);
      return { status: 200, body: { received: true, duplicate: true } };
    }
    return { status: 409, body: { error: 'Order is already paid with a different payment ID.' } };
  }

  await database.query(
    `update public.store_orders
     set payment_status = 'paid',
         razorpay_payment_id = $1,
         paid_at = now()
     where id = $2
       and payment_status = 'pending'`,
    [paymentEntity.id, savedOrder.id]
  );

  const notification = await notifyAdminsOfPaidOrder(savedOrder.id);
  return {
    status: 200,
    body: {
      received: true,
      orderId: savedOrder.id,
      adminNotificationStatus: notification.status,
    },
  };
}
