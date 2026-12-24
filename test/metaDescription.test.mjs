import test from 'node:test';
import assert from 'node:assert/strict';
import { META_LIMIT, productMeta, withEnding } from '../lib/metaDescription.js';

const meta = (description, name = 'Crochet Fox') => productMeta({ name, description, price: '₹1,050' });

test('a full first sentence is kept whole and followed by the price', () => {
  assert.equal(
    meta('A charming crochet bouquet featuring a rose, daisy, lavender, and tulip. A second sentence that is far too long to fit into the space that is left in the result.'),
    'A charming crochet bouquet featuring a rose, daisy, lavender, and tulip. ₹1,050. Made to order, delivered across India.'
  );
});

test('text that cannot fit is never cut mid-phrase', () => {
  const list = `A bouquet of nineteen flowers, each one made by hand: ${'roses, '.repeat(40)}and tulips.`;
  assert.match(meta(list), /^A bouquet of nineteen flowers, each one made by hand\. ₹1,050/);
  for (const text of ['', 'word '.repeat(80), `${'word '.repeat(80)}.`, 'Meet your new friend!', list]) {
    const result = meta(text);
    assert.ok(result.length <= META_LIMIT, result);
    assert.doesNotMatch(result, /…/);
    assert.match(result, /₹1,050/);
  }
  assert.match(meta('Meet your new friend!'), /^Crochet Fox, made by hand in India by our artists\./);
});

test('the longest ending that fits is used', () => {
  assert.equal(withEnding('abc.', ['a long ending.', 'short.'], 12), 'abc. short.');
  assert.equal(withEnding('abc.', ['a long ending.'], 12), 'abc.');
});
