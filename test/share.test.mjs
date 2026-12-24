import test from 'node:test';
import assert from 'node:assert/strict';
import { hintFor, shareImage } from '../lib/share.js';

const BASE = 'https://res.cloudinary.com/demo/image/upload/';

test('a shop photo becomes a wide preview showing the whole piece', () => {
  assert.equal(
    shareImage(`${BASE}v1/Nidsscrochet/owl.jpg`),
    `${BASE}c_pad,b_rgb:f3e9e2,w_1200,h_630,f_jpg,q_auto/v1/Nidsscrochet/owl.jpg`
  );
});

test('the homepage\'s resized photo gets the same wide preview', () => {
  assert.equal(shareImage(`${BASE}w_1000,q_82,f_auto/v1/a.png`), shareImage(`${BASE}v1/a.png`));
});

test('other addresses are left alone', () => {
  for (const url of ['https://www.nidsscrochet.in/icon-512.png', `${BASE}w_200/v1/owl.jpg`]) assert.equal(shareImage(url), url);
  assert.equal(shareImage(undefined), '');
});

test('a hint names the piece and links to it, with no price', () => {
  const hint = hintFor('Crochet Owl', 'https://www.nidsscrochet.in/product/owl');
  assert.match(hint.text, /Crochet Owl/);
  assert.doesNotMatch(hint.text, /₹/);
  assert.equal(hint.url, 'https://www.nidsscrochet.in/product/owl?utm_source=hint');
});
