import test from 'node:test';
import assert from 'node:assert/strict';
import { isOrderOpen } from '../lib/orderDates.js';

const page = { orderUntil: '2027-01-20' };

test('an order-by date lasts until midnight in India, then closes', () => {
  assert.equal(isOrderOpen(page, new Date('2027-01-20T23:30:00+05:30')), true);
  assert.equal(isOrderOpen(page, new Date('2027-01-21T00:05:00+05:30')), false);
});

test('pages without a date are always open', () => {
  assert.equal(isOrderOpen({}), true);
});
