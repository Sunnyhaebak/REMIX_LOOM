import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createRazorpayOrder,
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
        size: 'Adjustable Wrap Closure (30–36)',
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
    });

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
