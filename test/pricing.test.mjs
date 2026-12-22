import test from 'node:test';
import assert from 'node:assert/strict';
import { MIN_PAYABLE, priceOrder } from '../lib/pricing.js';

const item = (price, quantity = 1, extra = {}) => ({ price, quantity, ...extra });

test('delivery changes at exactly ₹500 and ₹1,600', () => {
  assert.equal(priceOrder([item(499)]).total, 569);
  assert.equal(priceOrder([item(500)]).total, 560);
  assert.equal(priceOrder([item(1599)]).total, 1659);
  assert.equal(priceOrder([item(1600)]).total, 1600);
  assert.equal(priceOrder([item(800, 2)]).shipping, 0);
});

test('prices saved as text still add up', () => {
  assert.equal(priceOrder([item('₹1,899', 2)]).total, 3798);
});

test('a coupon never raises delivery and never makes an order free', () => {
  assert.equal(priceOrder([item(1700)], { discountType: 'percentage', discountValue: 50 }).total, 850);
  assert.equal(priceOrder([item(799)], { discountType: 'fixed', discountValue: 9999 }).total, MIN_PAYABLE);
  assert.equal(priceOrder([item(799)], { discountType: 'fixed', discountValue: -50 }).total, 859);
});

test('an empty bag costs nothing', () => {
  assert.deepEqual(priceOrder([]), { subtotal: 0, shipping: 0, discount: 0, total: 0 });
});
