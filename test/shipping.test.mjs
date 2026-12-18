import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeShipping, shippingForProduct, tierShippingFor } from '../lib/shipping.js';

const item = (price, shipping_charges = null, quantity = 1) => ({ price, quantity, shipping_charges });
const sub = (items) => items.reduce((sum, i) => sum + i.price * i.quantity, 0);
const ship = (items) => computeShipping(items, sub(items));

test('tier boundaries', () => {
  assert.equal(tierShippingFor(499), 70);
  assert.equal(tierShippingFor(500), 60);
  assert.equal(tierShippingFor(1599), 60);
  assert.equal(tierShippingFor(1600), 0);
});

test('empty cart ships nothing', () => {
  assert.equal(computeShipping([], 0), 0);
});

test('no overrides uses the tier on the subtotal', () => {
  assert.equal(ship([item(549)]), 60);
  assert.equal(ship([item(298), item(150)]), 70);
  assert.equal(ship([item(900), item(800)]), 0);
  assert.equal(ship([item(400, null, 4)]), 0);
});

test('single item always pays what its product page advertises', () => {
  for (const [price, override] of [[549, 100], [1050, 25], [599, 70], [2000, 70], [298, 0], [549, null], [1600, null]]) {
    const product = { price, shipping_charges: override };
    assert.equal(ship([item(price, override)]), shippingForProduct(product, price), `${price}/${override}`);
  }
});

test('all items free → free, even under the tier', () => {
  assert.equal(ship([item(298, 0), item(100, 0)]), 0);
});

test('every item overridden → highest override (one parcel)', () => {
  assert.equal(ship([item(599, 70), item(799, 50)]), 70);
  assert.equal(ship([item(599, 70), item(298, 0)]), 70);
  assert.equal(ship([item(599, 70, 3)]), 70);
});

test('mixed cart → tier, but never below a positive override', () => {
  assert.equal(ship([item(549), item(599, 70)]), 70);   // tier 60 < override 70
  assert.equal(ship([item(200), item(100, 30)]), 70);   // tier 70 > override 30
  assert.equal(ship([item(1200), item(599, 70)]), 70);  // free tier, override still applies
  assert.equal(ship([item(1200), item(599, 0)]), 0);    // free override + free tier
  assert.equal(ship([item(300), item(100, 0)]), 70);    // one free item doesn't free the rest
});

test('string and invalid overrides are handled like the admin form sends them', () => {
  assert.equal(ship([item(549, '100')]), 100);
  assert.equal(ship([item(549, '')]), 60);
  assert.equal(ship([item(549, -5)]), 60);
  assert.equal(ship([item(549, 'abc')]), 60);
});
