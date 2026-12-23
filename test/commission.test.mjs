import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commissionMessage, commissionUrl, commissionPathFor } from '../lib/commission.js';
import { formatIndianAddress, isValidPincode, splitIndianAddress } from '../lib/address.js';

test('an empty brief still opens WhatsApp with a greeting', () => {
  assert.equal(commissionMessage(), "Hi Nidsscrochet! I'd like to commission a piece.");
});

test('only answered questions appear in the message', () => {
  const text = commissionMessage({ type: 'Bouquet', recipient: ' A  parent ' });
  assert.match(text, /Piece: Bouquet\nFor: A parent$/);
  assert.doesNotMatch(text, /When|Inspired/);
});

test('special characters survive in links', () => {
  const url = new URL(commissionUrl({ piece: 'Roses & lilies #1 100%' }));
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
