import test from 'node:test';
import assert from 'node:assert/strict';
import { INDIAN_STATES, formatIndianAddress, isValidPincode, splitIndianAddress } from '../lib/address.js';

test('PIN codes: six digits, not starting with 0', () => {
  for (const good of ['400001', '110001', '855107']) assert.ok(isValidPincode(good), good);
  for (const bad of ['', '40000', '4000011', '000001', 'abcdef', null, undefined]) assert.ok(!isValidPincode(bad), String(bad));
});

test('all 36 states and union territories are listed once', () => {
  assert.equal(new Set(INDIAN_STATES).size, INDIAN_STATES.length);
  assert.equal(INDIAN_STATES.length, 36);
});

test('an address survives being saved and loaded again', () => {
  const parts = { addressLine: 'Flat 12, Rose Apartments, MG Road', city: 'Mumbai', state: 'Maharashtra', pincode: '400001' };
  assert.deepEqual(splitIndianAddress(formatIndianAddress(parts)), parts);
});
