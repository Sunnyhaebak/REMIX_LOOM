import { createHmac } from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createRazorpayOrder,
  handleRazorpayWebhook,
  verifyRazorpayPayment,
} from './razorpayApi';

test('Razorpay API rejects invalid carts and signatures before gateway requests', async () => {
  const previousKeyId = process.env.RAZORPAY_KEY_ID;
  const previousKeySecret = process.env.RAZORPAY_KEY_SECRET;
  process.env.RAZORPAY_KEY_ID = 'rzp_test_validation';
  process.env.RAZORPAY_KEY_SECRET = 'test-secret';

  try {
    const invalidCart = await createRazorpayOrder({
      cart: [{ productId: 'not-a-product', quantity: 1 }],
      currency: 'INR',
    });
    assert.equal(invalidCart.status, 400);

    const invalidSignature = await verifyRazorpayPayment({
      razorpay_order_id: 'order_test',
      razorpay_payment_id: 'pay_test',
      razorpay_signature: '0'.repeat(64),
    });
    assert.equal(invalidSignature.status, 400);
  } finally {
    if (previousKeyId === undefined) {
      delete process.env.RAZORPAY_KEY_ID;
    } else {
      process.env.RAZORPAY_KEY_ID = previousKeyId;
    }

    if (previousKeySecret === undefined) {
      delete process.env.RAZORPAY_KEY_SECRET;
    } else {
      process.env.RAZORPAY_KEY_SECRET = previousKeySecret;
    }
  }
});

test('Razorpay checkout rejects apparel without an available size', async () => {
  const previousKeyId = process.env.RAZORPAY_KEY_ID;
  const previousKeySecret = process.env.RAZORPAY_KEY_SECRET;
  const previousDatabaseUrl = process.env.DATABASE_URL;
  process.env.RAZORPAY_KEY_ID = 'rzp_test_validation';
  process.env.RAZORPAY_KEY_SECRET = 'test-secret';
  delete process.env.DATABASE_URL;

  try {
    const result = await createRazorpayOrder({
      cart: [{ productId: 'wrap-trousers-chocolate', quantity: 1 }],
      currency: 'INR',
    });

    assert.equal(result.status, 400);
    assert.match(String(result.body.error), /available size/i);
  } finally {
    if (previousKeyId === undefined) delete process.env.RAZORPAY_KEY_ID;
    else process.env.RAZORPAY_KEY_ID = previousKeyId;
    if (previousKeySecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
    else process.env.RAZORPAY_KEY_SECRET = previousKeySecret;
    if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousDatabaseUrl;
  }
});

test('Razorpay order creation requires customer authentication before checkout', async () => {
  const previousKeyId = process.env.RAZORPAY_KEY_ID;
  const previousKeySecret = process.env.RAZORPAY_KEY_SECRET;
  const previousDatabaseUrl = process.env.DATABASE_URL;
  const previousFetch = globalThis.fetch;
  let fetchCalled = false;
  process.env.RAZORPAY_KEY_ID = 'rzp_test_validation';
  process.env.RAZORPAY_KEY_SECRET = 'test-secret';
  delete process.env.DATABASE_URL;
  globalThis.fetch = async () => {
    fetchCalled = true;
    return new Response('{}', { status: 500 });
  };

  try {
    const validPayload = {
      cart: [{
        productId: 'wrap-trousers-chocolate',
        quantity: 1,
        size: '32',
      }],
      currency: 'INR',
      address: {
        fullName: 'Test Customer',
        email: 'test@example.com',
        phone: '+919876543210',
        street: '1 Test Street',
        city: 'Bengaluru',
        postalCode: '560001',
        country: 'India',
      },
    };

    const unauthenticated = await createRazorpayOrder(validPayload);
    assert.equal(unauthenticated.status, 401);
    assert.match(String(unauthenticated.body.error), /sign in/i);
    assert.equal(fetchCalled, false);

    const malformed = await createRazorpayOrder(validPayload, 'Basic abc123');
    assert.equal(malformed.status, 401);
    assert.equal(fetchCalled, false);
  } finally {
    if (previousKeyId === undefined) delete process.env.RAZORPAY_KEY_ID;
    else process.env.RAZORPAY_KEY_ID = previousKeyId;

    if (previousKeySecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
    else process.env.RAZORPAY_KEY_SECRET = previousKeySecret;

    if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousDatabaseUrl;

    globalThis.fetch = previousFetch;
  }
});

test('Razorpay order creation refuses checkout when database persistence is unavailable', async () => {
  const previousKeyId = process.env.RAZORPAY_KEY_ID;
  const previousKeySecret = process.env.RAZORPAY_KEY_SECRET;
  const previousDatabaseUrl = process.env.DATABASE_URL;
  const previousFetch = globalThis.fetch;
  let fetchCalled = false;
  process.env.RAZORPAY_KEY_ID = 'rzp_test_validation';
  process.env.RAZORPAY_KEY_SECRET = 'test-secret';
  delete process.env.DATABASE_URL;
  globalThis.fetch = async () => {
    fetchCalled = true;
    return new Response('{}', { status: 500 });
  };

  try {
    const result = await createRazorpayOrder({
      cart: [{
        productId: 'wrap-trousers-chocolate',
        quantity: 1,
        size: '32',
      }],
      currency: 'INR',
      address: {
        fullName: 'Test Customer',
        email: 'test@example.com',
        phone: '+919876543210',
        street: '1 Test Street',
        city: 'Bengaluru',
        postalCode: '560001',
        country: 'India',
      },
    }, 'Bearer test-session-token');

    assert.equal(result.status, 503);
    assert.equal(fetchCalled, false);
  } finally {
    if (previousKeyId === undefined) delete process.env.RAZORPAY_KEY_ID;
    else process.env.RAZORPAY_KEY_ID = previousKeyId;

    if (previousKeySecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
    else process.env.RAZORPAY_KEY_SECRET = previousKeySecret;

    if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousDatabaseUrl;

    globalThis.fetch = previousFetch;
  }
});

test('Razorpay webhook fails closed without secret, rejects bad signatures, and ignores non-payment events', async () => {
  const previousSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  delete process.env.RAZORPAY_WEBHOOK_SECRET;
  const payload = JSON.stringify({ event: 'payment.authorized', payload: {} });

  try {
    const missingSecret = await handleRazorpayWebhook(payload, '0'.repeat(64));
    assert.equal(missingSecret.status, 503);

    process.env.RAZORPAY_WEBHOOK_SECRET = 'webhook-test-secret';
    const badSignature = await handleRazorpayWebhook(payload, 'f'.repeat(64));
    assert.equal(badSignature.status, 400);

    const validSignature = createHmac('sha256', 'webhook-test-secret')
      .update(payload)
      .digest('hex');
    const ignored = await handleRazorpayWebhook(payload, validSignature);
    assert.equal(ignored.status, 200);
    assert.equal(ignored.body.ignored, true);
  } finally {
    if (previousSecret === undefined) delete process.env.RAZORPAY_WEBHOOK_SECRET;
    else process.env.RAZORPAY_WEBHOOK_SECRET = previousSecret;
  }
});
