import test from 'node:test';
import assert from 'node:assert/strict';
import { PRODUCTS } from '../data/products';
import {
  addToCart,
  updateCartQuantity,
  getCartCount,
  calculateTotals,
  formatMoney,
  validateShippingAddress,
  hasValidationErrors,
  buildOrderConfirmation,
  validateCustomerLogin,
  getNextShowcaseIndex,
  filterCustomerOrders,
  SEED_ORDERS,
  SEED_SAVED_ADDRESSES,
  upsertSavedAddress,
  type CartItem,
  type ShippingAddress,
} from './storeLogic';

test('cart operations add, increment, and remove items cleanly', () => {
  let cart: CartItem[] = [];
  cart = addToCart(cart, 'quiet-morning-canvas', 1);
  cart = addToCart(cart, 'quiet-morning-canvas', 2);
  cart = addToCart(cart, 'zia-microsuede-sand', 1);

  assert.equal(getCartCount(cart), 4);

  cart = updateCartQuantity(cart, 'quiet-morning-canvas', 1);
  assert.equal(getCartCount(cart), 2);

  cart = updateCartQuantity(cart, 'zia-microsuede-sand', 0);
  assert.equal(cart.length, 1);
  assert.equal(cart[0].productId, 'quiet-morning-canvas');
});

test('multi-currency totals compute shipping thresholds accurately', () => {
  const singleCanvas: CartItem[] = [{ productId: 'quiet-morning-canvas', quantity: 1 }];
  const usdSingle = calculateTotals(singleCanvas, 'USD');
  assert.equal(usdSingle.subtotal, 38);
  assert.equal(usdSingle.shippingCost, 8);
  assert.equal(usdSingle.total, 46);
  assert.equal(usdSingle.qualifiesFreeShipping, false);
  assert.equal(usdSingle.freeShippingRemaining, 37);

  const twoCanvas: CartItem[] = [{ productId: 'quiet-morning-canvas', quantity: 2 }];
  const usdDouble = calculateTotals(twoCanvas, 'USD');
  assert.equal(usdDouble.subtotal, 76);
  assert.equal(usdDouble.shippingCost, 0);
  assert.equal(usdDouble.qualifiesFreeShipping, true);

  const inrSuede: CartItem[] = [{ productId: 'zia-microsuede-sand', quantity: 1 }];
  const inrTotals = calculateTotals(inrSuede, 'INR');
  assert.equal(inrTotals.subtotal, 2790);
  assert.equal(inrTotals.shippingCost, 0);
  assert.equal(formatMoney(inrTotals.total, 'INR'), '₹2,790');
});

test('address validation rejects incomplete inputs without silent fallbacks', () => {
  const emptyAddress: ShippingAddress = {
    fullName: '',
    email: 'bad-email',
    phone: '123',
    street: '12',
    city: '',
    postalCode: '',
    country: '',
  };

  const errors = validateShippingAddress(emptyAddress);
  assert.equal(hasValidationErrors(errors), true);
  assert.ok(errors.fullName);
  assert.ok(errors.email);
  assert.ok(errors.phone);
  assert.ok(errors.street);
  assert.ok(errors.city);
  assert.ok(errors.postalCode);
  assert.ok(errors.country);

  const validAddress: ShippingAddress = {
    fullName: 'Meera Nair',
    email: 'meera@example.com',
    phone: '+91 98765 43210',
    street: '42 Indiranagar 100 Feet Road',
    city: 'Bengaluru',
    postalCode: '560038',
    country: 'India',
  };

  const validErrors = validateShippingAddress(validAddress);
  assert.equal(hasValidationErrors(validErrors), false);
});

test('buildOrderConfirmation creates deterministic prepaid receipt', () => {
  const receipt = buildOrderConfirmation({
    cart: [{ productId: 'zia-microsuede-stone', quantity: 1 }],
    currency: 'USD',
    address: {
      fullName: 'Clara Chen',
      email: 'clara@example.com',
      phone: '+1 415 555 0142',
      street: '742 Evergreen Terrace',
      city: 'San Francisco',
      postalCode: '94107',
      country: 'United States',
    },
    paymentMethod: 'apple_google_pay',
    seed: 1042,
  });

  assert.equal(receipt.orderNumber, 'LR-1042');
  assert.equal(receipt.trackingCode, 'TRK-1042IN');
  assert.equal(receipt.subtotal, 68);
  assert.equal(receipt.shippingCost, 8);
  assert.equal(receipt.total, 76);
  assert.equal(receipt.items[0].name, 'Zia Microsuede Tote — Stone Grey');
  assert.equal(receipt.gatewayLabel, 'Razorpay Secure Checkout');
});

test('customer login validation and order lookup work accurately', () => {
  const bad = validateCustomerLogin({ email: 'not-an-email', name: 'A' });
  assert.ok(bad.email);
  assert.ok(bad.name);

  const good = validateCustomerLogin({ email: 'Meera@Example.com', name: 'Meera Nair' });
  assert.equal(Object.keys(good).length, 0);

  const matched = filterCustomerOrders(SEED_ORDERS, 'MEERA@example.com');
  assert.equal(matched.length, 1);
  assert.equal(matched[0].orderNumber, 'LR-2048');

  const unmatched = filterCustomerOrders(SEED_ORDERS, 'other@example.com');
  assert.equal(unmatched.length, 0);
});

test('showcase swipe index wraps cleanly left and right', () => {
  assert.equal(getNextShowcaseIndex(0, 'next', 5), 1);
  assert.equal(getNextShowcaseIndex(4, 'next', 5), 0);
  assert.equal(getNextShowcaseIndex(0, 'prev', 5), 4);
  assert.equal(getNextShowcaseIndex(2, 'prev', 5), 1);
});

test('catalog includes two Pixel Edition totes and totals calculate accurately', () => {
  const pixelTotes = PRODUCTS.filter((p) => p.line === 'pixel');
  assert.equal(pixelTotes.length, 2);
  assert.equal(pixelTotes[0].isPixelEdition, true);
  assert.equal(pixelTotes[1].isPixelEdition, true);

  const pixelTotals = calculateTotals(
    [{ productId: pixelTotes[0].id, quantity: 1 }],
    'USD'
  );
  assert.equal(pixelTotals.subtotal, 44);
  assert.equal(pixelTotals.shippingCost, 8);
  assert.equal(pixelTotals.total, 52);

  assert.equal(getNextShowcaseIndex(6, 'next', PRODUCTS.length), 0);
  assert.equal(getNextShowcaseIndex(0, 'prev', PRODUCTS.length), 6);

  for (const product of PRODUCTS) {
    assert.ok(product.cutoutImage.endsWith('.png'), `${product.id} cutoutImage must be png`);
    assert.ok(
      product.insideCutoutImage.endsWith('.png'),
      `${product.id} insideCutoutImage must be png`
    );
  }
});

test('saved addresses seed Home, Work, Other and upsert cleanly', () => {
  assert.equal(SEED_SAVED_ADDRESSES.length, 3);
  assert.deepEqual(
    SEED_SAVED_ADDRESSES.map((entry) => entry.label),
    ['Home', 'Work', 'Other']
  );

  const updated = upsertSavedAddress(SEED_SAVED_ADDRESSES, 'Work', {
    fullName: 'Aarav Rao',
    email: 'aarav@example.com',
    phone: '+91 99887 76655',
    street: '101 Church Street Studio',
    city: 'Bengaluru',
    postalCode: '560001',
    country: 'India',
  });

  assert.equal(updated.list.length, 3);
  assert.equal(updated.selectedId, 'addr-work');
  const workEntry = updated.list.find((e) => e.label === 'Work');
  assert.equal(workEntry?.address.fullName, 'Aarav Rao');
  assert.equal(workEntry?.address.street, '101 Church Street Studio');
});

