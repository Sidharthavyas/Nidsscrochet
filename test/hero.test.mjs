import test from 'node:test';
import assert from 'node:assert/strict';
import { HERO_PIECES, heroForDay, storyForDay } from '../lib/hero.js';

const products = HERO_PIECES.map(({ slug }) => ({ slug, images: [`${slug}-0`] }));
const at = (iso) => new Date(iso).getTime();

test('the hero starts with the elephant and changes at midnight in India', () => {
  assert.equal(heroForDay(products, at('2026-12-22T12:00:00+05:30')).slug, HERO_PIECES[0].slug);
  assert.equal(heroForDay(products, at('2026-12-22T23:59:00+05:30')).slug, HERO_PIECES[0].slug);
  assert.equal(heroForDay(products, at('2026-12-23T00:01:00+05:30')).slug, HERO_PIECES[1].slug);
});

test('a week shows every piece once, then starts again', () => {
  const start = at('2026-12-22T12:00:00+05:30');
  const week = Array.from({ length: 8 }, (_, i) => heroForDay(products, start + i * 86400000).slug);
  assert.equal(new Set(week.slice(0, 7)).size, 7);
  assert.equal(week[7], week[0]);
});

test('the chosen photo is used wherever it sits, and the main photo if it was deleted', () => {
  const { slug, photo } = HERO_PIECES[0];
  const day = at('2026-12-22T12:00:00+05:30');
  const chosen = `https://example.com/${photo}.jpg`;
  assert.equal(heroForDay([{ slug, images: ['main.jpg', 'other.jpg', chosen] }], day).image, chosen);
  assert.equal(heroForDay([{ slug, images: ['main.jpg', 'other.jpg'] }], day).image, 'main.jpg');
});

test('missing pieces are skipped and dates before the start still work', () => {
  assert.equal(heroForDay([]), null);
  assert.ok(heroForDay(products.slice(2, 3), at('2026-01-01T00:00:00Z')));
});

test('the story photo changes daily and never matches the hero', () => {
  const start = at('2026-12-22T12:00:00+05:30');
  for (let count = 2; count <= products.length; count += 1) {
    const some = products.slice(0, count);
    const seen = new Set();
    for (let i = 0; i < count; i += 1) {
      const story = storyForDay(some, start + i * 86400000).slug;
      assert.notEqual(story, heroForDay(some, start + i * 86400000).slug);
      seen.add(story);
    }
    assert.equal(seen.size, count);
  }
  assert.equal(storyForDay(products.slice(0, 1)), null);
});
