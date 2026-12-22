import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commissionMessage, commissionUrl, commissionPathFor, readableDate } from '../lib/commission.js';
import { formatIndianAddress, isValidPincode, splitIndianAddress } from '../lib/address.js';

test('an empty brief still opens WhatsApp with a greeting', () => {
  assert.equal(commissionMessage(), "Hi Nidsscrochet! I'd like to commission a piece.");
});

test('only answered questions appear in the message', () => {
  const text = commissionMessage({ type: 'Bouquet', occasion: ' My  parents ', date: '2027-02-14' });
  assert.match(text, /Piece: Bouquet\nFor: My parents\nNeeded by: 14 February 2027$/);
  assert.doesNotMatch(text, /Budget|Idea|Delivery/);
});

test('impossible dates are dropped', () => {
  assert.equal(readableDate('2027-02-31'), '');
  assert.equal(readableDate('soon'), '');
});

test('special characters survive in links', () => {
  const url = new URL(commissionUrl({ details: 'Roses & lilies #1 100%' }));
  assert.match(url.searchParams.get('text'), /Roses & lilies #1 100%/);
  assert.equal(commissionPathFor('Rose & Sunflower'), '/commission?piece=Rose%20%26%20Sunflower#start');
});

test('addresses round-trip through the saved one-line form', () => {
  const parts = { addressLine: 'Flat 12, Rose Apartments, MG Road', city: 'Pune', state: 'Maharashtra', pincode: '411001' };
  assert.deepEqual(splitIndianAddress(formatIndianAddress(parts)), parts);
});

test('older free-text addresses stay whole', () => {
  const old = '12 Hill Road, Bandra, Mumbai 400050';
  assert.deepEqual(splitIndianAddress(old), { addressLine: old, city: '', state: '', pincode: '' });
});

test('PIN codes', () => {
  assert.ok(isValidPincode('400001'));
  for (const bad of ['012345', '40000', '4000011', '', null]) assert.equal(isValidPincode(bad), false);
});
