import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveConsentedIdentity, parseIdCookie, serialiseIdCookie, isSafeId,
  extractRefCode, isRefCode, makeRefCode, REF_ALPHABET,
} from '../lib/attribution.js';

const chatgpt = { group: 'ai', name: 'ChatGPT' };
const direct = { group: 'direct', name: 'Direct' };
const google = { group: 'search', name: 'Google' };

test('a new visitor gets new ids and first touch = this session source', () => {
  const r = resolveConsentedIdentity({ visitorRaw: '', sessionRaw: '', incoming: chatgpt });
  assert.ok(isSafeId(r.visitorId) && isSafeId(r.sessionId));
  assert.equal(r.isNewVisitor, true);
  assert.deepEqual(r.firstTouch, chatgpt);
  assert.deepEqual(r.source, chatgpt);
});

test('navigation inside a session keeps the session source (no referrer on later hits)', () => {
  const first = resolveConsentedIdentity({ visitorRaw: '', sessionRaw: '', incoming: chatgpt });
  const next = resolveConsentedIdentity({ visitorRaw: first.visitorValue, sessionRaw: first.sessionValue, incoming: direct });
  assert.equal(next.visitorId, first.visitorId);
  assert.equal(next.sessionId, first.sessionId);
  assert.deepEqual(next.source, chatgpt);
});

test('first touch survives a later direct return visit; last touch is the new session', () => {
  const first = resolveConsentedIdentity({ visitorRaw: '', sessionRaw: '', incoming: chatgpt });
  const later = resolveConsentedIdentity({ visitorRaw: first.visitorValue, sessionRaw: '', incoming: direct });
  assert.equal(later.visitorId, first.visitorId);
  assert.equal(later.isNewSession, true);
  assert.notEqual(later.sessionId, first.sessionId);
  assert.deepEqual(later.firstTouch, chatgpt);
  assert.deepEqual(later.source, direct);
});

test('first touch is not overwritten by a later Google visit', () => {
  const first = resolveConsentedIdentity({ visitorRaw: '', sessionRaw: '', incoming: chatgpt });
  const later = resolveConsentedIdentity({ visitorRaw: first.visitorValue, sessionRaw: '', incoming: google });
  assert.deepEqual(later.firstTouch, chatgpt);
  assert.deepEqual(later.source, google);
});

test('an old-format visitor cookie (id only) gets an unknown first touch, never a guess', () => {
  const id = 'a'.repeat(32);
  const r = resolveConsentedIdentity({ visitorRaw: id, sessionRaw: '', incoming: google });
  assert.equal(r.visitorId, id);
  assert.equal(r.firstTouch.group, 'unknown');
});

test('a direct session start is upgraded when a real referrer arrives', () => {
  const first = resolveConsentedIdentity({ visitorRaw: '', sessionRaw: '', incoming: direct });
  const next = resolveConsentedIdentity({ visitorRaw: first.visitorValue, sessionRaw: first.sessionValue, incoming: google });
  assert.deepEqual(next.source, google);
});

test('tampered cookies are rejected', () => {
  assert.equal(parseIdCookie('not-an-id.ai.x').id, null);
  assert.equal(parseIdCookie(`${'b'.repeat(32)}.evil.x`).source, null);
  const value = serialiseIdCookie('c'.repeat(32), chatgpt);
  assert.deepEqual(parseIdCookie(value).source, chatgpt);
});

test('reference codes: format, extraction, alphabet without lookalikes', () => {
  for (let i = 0; i < 50; i += 1) assert.ok(isRefCode(makeRefCode()));
  assert.equal(extractRefCode('Hi! Website ref nc-7f3kq2 (optional)'), 'NC-7F3KQ2');
  assert.equal(extractRefCode('no code here'), null);
  assert.equal(extractRefCode('NC-7F3KO2'), null); // O is not in the alphabet
  for (const ch of '01ILO') assert.ok(!REF_ALPHABET.includes(ch));
});
