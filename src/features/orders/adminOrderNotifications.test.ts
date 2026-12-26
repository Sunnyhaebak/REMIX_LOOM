import test from 'node:test';
import assert from 'node:assert/strict';
import type { OrderConfirmation } from '../../utils/storeLogic.js';
import { buildAdminOrderEmail } from './adminOrderNotifications.js';

test('paid-order email includes purchase details and escapes untrusted HTML', () => {
  const order: OrderConfirmation = {
    orderNumber: 'LR-TEST-1',
    placedAtIso: '2026-12-26T00:00:00.000Z',
    currency: 'INR',
    items: [
      {
        productId: 'jacket',
        name: '<script>alert("x")</script>',
        quantity: 2,
        unitPrice: 3200,
        lineTotal: 6400,
        size: '32',
        sizeLabel: 'Waist',
      },
    ],
    subtotal: 6400,
    shippingCost: 0,
    total: 6400,
    address: {
      fullName: '<img src=x>',
      email: 'buyer@example.com',
      phone: '1234567890',
      street: '<b>12 Main St</b>',
      city: 'Pune',
      postalCode: '411001',
      country: 'India',
    },
    paymentMethod: 'razorpay',
    gatewayLabel: 'Razorpay',
    trackingCode: 'Pending',
  };

  const email = buildAdminOrderEmail(order, '<strong>Buyer</strong>', 'buyer@example.com');

  assert.equal(email.subject, 'New paid order LR-TEST-1');
  assert.match(email.text, /6,400/);
  assert.match(email.text, /buyer@example.com/);
  assert.match(email.text, /Waist 32 × 2/);
  assert.doesNotMatch(email.html, /<script>|<img|<b>/);
  assert.match(email.html, /&lt;script&gt;/);
  assert.match(email.html, /&lt;strong&gt;Buyer&lt;\/strong&gt;/);
  assert.match(email.html, /Waist 32 × 2/);
});
