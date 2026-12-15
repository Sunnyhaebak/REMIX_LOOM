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
