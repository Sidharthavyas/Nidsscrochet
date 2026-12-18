import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveConsent, referrerOrigin, safeUtmSource, GRANT_MAX_AGE_DAYS } from '../lib/consent.js';

const now = Date.parse('2026-12-18T12:00:00Z');
const daysAgo = (d) => new Date(now - d * 86400000).toISOString();
const yes = (extra = {}) => ({ v: 2, analytics: 'granted', gpc: false, at: daysAgo(10), ...extra });
const no = { v: 2, analytics: 'denied', gpc: false, at: daysAgo(10) };

test('no choice: ask, unless the browser sends a privacy signal', () => {
  assert.equal(resolveConsent(null, { now }), null);
  assert.equal(resolveConsent(null, { gpc: true, now }), 'denied');
  assert.equal(resolveConsent(null, { dnt: true, now }), 'denied');
});

test('an explicit no is always no', () => {
  assert.equal(resolveConsent(no, { now }), 'denied');
});

test('a recent yes is yes', () => {
  assert.equal(resolveConsent(yes(), { now }), 'granted');
});

test('P07: GPC switched on after the yes overrides it', () => {
  assert.equal(resolveConsent(yes(), { gpc: true, now }), 'denied');
});

test('a yes given while GPC was already on is an explicit opt-in', () => {
  assert.equal(resolveConsent(yes({ gpc: true }), { gpc: true, now }), 'granted');
});

test('DNT alone does not override an explicit yes', () => {
  assert.equal(resolveConsent(yes(), { dnt: true, now }), 'granted');
});

test('P06: an old yes is asked again', () => {
  assert.equal(resolveConsent(yes({ at: daysAgo(GRANT_MAX_AGE_DAYS + 1) }), { now }), null);
  assert.equal(resolveConsent(yes({ at: daysAgo(GRANT_MAX_AGE_DAYS + 1) }), { gpc: true, now }), 'denied');
  assert.equal(resolveConsent(yes({ at: 'garbage' }), { now }), null);
});

test('P08: only the referring origin leaves the browser', () => {
  assert.equal(referrerOrigin('https://www.google.com/search?q=priya%40mail.com+crochet'), 'https://www.google.com');
  assert.equal(referrerOrigin('https://l.instagram.com/?u=https%3A%2F%2Fx&e=abc'), 'https://l.instagram.com');
  assert.equal(referrerOrigin(''), '');
  assert.equal(referrerOrigin('android-app://com.google.android.gm/'), '');
  assert.equal(referrerOrigin('not a url'), '');
});

test('P08: utm_source must look like a campaign label', () => {
  assert.equal(safeUtmSource('chatgpt.com'), 'chatgpt.com');
  assert.equal(safeUtmSource('instagram_bio'), 'instagram_bio');
  assert.equal(safeUtmSource('priya@mail.com'), '');
  assert.equal(safeUtmSource('+919876543210'), '');
  assert.equal(safeUtmSource('a'.repeat(41)), '');
  assert.equal(safeUtmSource('two words'), '');
});
