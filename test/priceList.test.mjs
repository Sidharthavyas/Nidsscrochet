import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPriceList, fillPrices, kindOf } from '../lib/priceList.js';

test('a piece is grouped by what it is, not where it is filed', () => {
  assert.equal(kindOf('Handmade Crochet Sunflower Bouquet Keychain'), 'Keychains');
  assert.equal(kindOf('Handmade Crochet Panda Charm– Amigurumi Toy'), 'Keychains');
  assert.equal(kindOf('Bunny in Bloom – Custom Crochet Bouquet'), 'Bouquets');
  assert.equal(kindOf('Handmade Crochet Dog Steering Wheel Cover'), 'Car hangings & covers');
  assert.equal(kindOf('Handmade Crochet Deer Plushie'), 'Plushies');
});

test('answers carry the live range, and still read well without prices', () => {
  const list = buildPriceList([{ name: 'B Plushie', price: 2300 }, { name: 'A Plushie', price: 799 }, { name: 'C Plushie', price: 0 }]);
  assert.deepEqual(list.map((g) => [g.kind, g.items.length]), [['Plushies', 2]]);
  assert.equal(fillPrices('It costs {price:Plushies}.', list), 'It costs ₹799 to ₹2,300.');
  assert.equal(fillPrices('It costs {price:Dolls}.', []), 'It costs a price that depends on the design.');
});
