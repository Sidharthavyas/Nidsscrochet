import test from 'node:test';
import assert from 'node:assert/strict';
import { WHOLESALE_PIECES, wholesaleMessage } from '../lib/bulkOrders.js';

test('the wholesale message carries the taps and leaves the shop details to fill in', () => {
  const text = wholesaleMessage({ pieces: ['Keychains', 'Soft toys'], quantity: 'About 100 pieces' });
  assert.match(text, /^Pieces: Keychains, Soft toys$/m);
  assert.match(text, /^Quantity: About 100 pieces$/m);
  assert.match(text, /^City and country:$/m);
});

test('with nothing tapped it still asks for the catalogue', () => {
  assert.match(wholesaleMessage(), /wholesale catalogue and prices/);
  assert.equal(WHOLESALE_PIECES.length, 5);
});
