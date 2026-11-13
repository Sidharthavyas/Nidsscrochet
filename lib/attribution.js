// lib/attribution.js
// ---------------------------------------------------------------------------
// Pure helpers for the consented analytics identity (no Next.js, no database),
// so the rules can be unit-tested with `node --test`.
//
// Only used AFTER the visitor accepts analytics (see docs/analytics-privacy-plan.md):
//   visitor cookie  nidss_av = <analyticsId>.<firstGroup>.<base64url firstName>   180 days
//   session cookie  nidss_as = <sessionId>.<group>.<base64url name>              30 min sliding
//
// First touch = the source of the first consented session. It is kept for the
// life of the visitor cookie and never overwritten by a later "Direct" visit.
// Last touch  = the source of the current session.
// Visitor cookies from before Nov 2026 carry no first touch; for those it is
// recorded as "unknown" rather than guessed.
// ---------------------------------------------------------------------------

import crypto from 'crypto';

export const UNKNOWN_SOURCE = { group: 'unknown', name: 'Unknown' };

export function newId() {
  return crypto.randomBytes(16).toString('hex'); // 32 chars, opaque
}

export function isSafeId(value) {
  return typeof value === 'string' && /^[a-f0-9]{32}$/.test(value);
}

const SAFE_GROUP = /^(ai|search|social|direct|other|unknown)$/;

export function encodeName(name) {
  return Buffer.from(String(name || '').slice(0, 60), 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export function decodeName(encoded) {
  if (!encoded) return '';
  try {
    return Buffer.from(String(encoded).replace(/-/g, '+').replace(/_/g, '/'), 'base64')
      .toString('utf8')
      .replace(/[^\p{L}\p{N} .()&'-]/gu, '')
      .slice(0, 60);
  } catch {
    return '';
  }
}

/** "<id>.<group>.<name>" → { id, source } (source null when absent or malformed). */
export function parseIdCookie(raw) {
  const [id, group, name] = String(raw || '').split('.');
  if (!isSafeId(id)) return { id: null, source: null };
  if (!group || !SAFE_GROUP.test(group)) return { id, source: null };
  return { id, source: { group, name: decodeName(name) || (group === 'direct' ? 'Direct' : 'Other') } };
}

export function serialiseIdCookie(id, source) {
  const group = SAFE_GROUP.test(source?.group || '') ? source.group : 'unknown';
  return `${id}.${group}.${encodeName(source?.name || 'Unknown')}`;
}

/**
 * Works out the consented identity for one hit.
 *
 * @param {object} input
 * @param {string} input.visitorRaw  current nidss_av cookie value (or '')
 * @param {string} input.sessionRaw  current nidss_as cookie value (or '')
 * @param {{group:string,name:string}} input.incoming  source of this hit
 * @returns {{ visitorId, sessionId, isNewVisitor, isNewSession, source, firstTouch, visitorValue, sessionValue }}
 */
export function resolveConsentedIdentity({ visitorRaw, sessionRaw, incoming }) {
  const hit = incoming && SAFE_GROUP.test(incoming.group || '')
    ? { group: incoming.group, name: String(incoming.name || 'Other').slice(0, 60) }
    : { group: 'direct', name: 'Direct' };

  const visitor = parseIdCookie(visitorRaw);
  const session = parseIdCookie(sessionRaw);

  const isNewVisitor = !visitor.id;
  const visitorId = visitor.id || newId();
  const isNewSession = !session.id;
  const sessionId = session.id || newId();

  // Last touch: keep the session's source, except upgrade a "direct" start
  // once a real referrer shows up (e.g. the first hit was a prefetch).
  let source = hit;
  if (session.id && session.source) {
    source = session.source.group === 'direct' && hit.group !== 'direct' ? hit : session.source;
  }

  // First touch: never overwritten. A brand-new visitor takes this session's
  // source; an old-format cookie with no stored first touch is "unknown".
  let firstTouch;
  if (visitor.source) {
    firstTouch = visitor.source;
  } else if (isNewVisitor) {
    firstTouch = source;
  } else {
    firstTouch = UNKNOWN_SOURCE;
  }

  return {
    visitorId,
    sessionId,
    isNewVisitor,
    isNewSession,
    source,
    firstTouch,
    visitorValue: serialiseIdCookie(visitorId, firstTouch),
    sessionValue: serialiseIdCookie(sessionId, source),
  };
}

// ---------------------------------------------------------------------------
// WhatsApp enquiry reference codes
// ---------------------------------------------------------------------------
// Random, opaque, encodes nothing. 31 symbols without lookalikes (no 0/O, 1/I/L),
// 6 characters → ~887 million combinations.

export const REF_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const REF_CODE_RE = /^NC-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/;

/** Finds a reference code inside free text ("…ref nc-7f3kq2…") and normalises it. */
export function extractRefCode(text) {
  const match = String(text || '').toUpperCase().match(/NC-?([23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6})\b/);
  return match ? `NC-${match[1]}` : null;
}

export function isRefCode(value) {
  return REF_CODE_RE.test(String(value || ''));
}

/** Server/test helper; the browser builds the same format with crypto.getRandomValues. */
export function makeRefCode(randomBytes = crypto.randomBytes(6)) {
  let out = 'NC-';
  for (let i = 0; i < 6; i += 1) out += REF_ALPHABET[randomBytes[i] % REF_ALPHABET.length];
  return out;
}
