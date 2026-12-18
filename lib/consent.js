// lib/consent.js
// The visitor's analytics-cookie choice, kept in localStorage. Analytics is the
// only optional category on this site — there are no advertising cookies — so
// the choice is a single yes/no. Until the visitor says yes:
//   - Google Analytics is not loaded at all (pages/_app.js), and
//   - first-party analytics runs cookieless (lib/analyticsClient.js sends
//     consent: false and pages/api/analytics/track.js sets no cookies).
// Strictly necessary storage (login, cart, checkout) never waits for consent.
//
// The decision is also recorded server-side (pages/api/analytics/consent.js):
// accepting mints the pseudonymous analytics id; withdrawing deletes the
// events recorded under it and expires the cookies.
//
// Bump CONSENT_VERSION when the purposes change so everyone is asked again —
// and the matching `c.v===2` check in the inline script in pages/_document.js.
// v2 (Nov 2026): purposes spelled out, optional WhatsApp enquiry reference.
//
// Browser privacy signals (Dec 2026): if the visitor has made no choice and
// their browser sends Global Privacy Control or Do Not Track, we treat that as
// "Reject analytics" and don't show the banner (the privacy policy says so, as
// California's CalOPPA requires a Do Not Track statement). An explicit choice
// in Cookie settings always wins. Keep the inline script in pages/_document.js
// in step with browserPrivacySignal().
//
// Dec 2026 privacy-audit fixes:
//   - P03: the latest decision in this tab is kept in memory and wins over
//     storage, so a "No" applies even when localStorage is blocked or full.
//   - P04: a decision made in another tab reaches this one ("storage" event)
//     and is re-dispatched as CONSENT_EVENT, so GA stops in every open tab.
//   - P07: Global Privacy Control switched on AFTER an earlier "Yes" overrides
//     it. A "Yes" given while GPC was already on is an explicit opt-in and stands.
//   - P06: a "Yes" is asked again after GRANT_MAX_AGE_DAYS.
//   - P05: a withdrawal whose server-side erasure failed is retried on the
//     next page load (ERASE_PENDING_KEY holds only a flag, no identifier).

export const CONSENT_KEY = 'nidss_consent';
export const CONSENT_VERSION = 2;
// Shown in ConsentRecord so a decision can be tied to the wording in force.
export const PRIVACY_POLICY_VERSION = '2026-12';
export const CONSENT_EVENT = 'nidss:consent-change';
export const OPEN_SETTINGS_EVENT = 'nidss:open-cookie-settings';
// A stored "Yes" older than this is treated as unanswered and the banner returns.
// Matches the 180-day analytics cookie (lib/analytics.js VISITOR_MAX_AGE).
export const GRANT_MAX_AGE_DAYS = 180;
const ERASE_PENDING_KEY = 'nidss_erase_pending';

// This tab's latest decision ({ analytics, gpc, at }); authoritative over storage.
let memoryDecision = null;

/** True when the browser sends Global Privacy Control (the legally relevant signal). */
function gpcSignal() {
  try {
    return typeof window !== 'undefined' && window.navigator?.globalPrivacyControl === true;
  } catch {
    return false;
  }
}

/** True when the browser asks sites not to track (Global Privacy Control or Do Not Track). */
export function browserPrivacySignal() {
  if (typeof window === 'undefined') return false;
  try {
    const nav = window.navigator || {};
    return nav.globalPrivacyControl === true || nav.doNotTrack === '1' || window.doNotTrack === '1';
  } catch {
    return false;
  }
}

/**
 * 'granted' | 'denied' | null (not asked yet, or asked under an older version).
 * With no stored choice, a browser privacy signal counts as 'denied'.
 */
function readStored() {
  try {
    const stored = JSON.parse(window.localStorage.getItem(CONSENT_KEY) || 'null');
    return stored && stored.v === CONSENT_VERSION ? stored : null;
  } catch {
    return null;
  }
}

/** Pure decision rule, exported for tests. */
export function resolveConsent(decision, { gpc = false, dnt = false, now = Date.now() } = {}) {
  if (decision) {
    if (decision.analytics !== 'granted') return 'denied';
    // GPC turned on since the "Yes" was given: the newer opt-out wins.
    if (gpc && decision.gpc !== true) return 'denied';
    const at = Date.parse(decision.at || '');
    if (!Number.isFinite(at) || now - at > GRANT_MAX_AGE_DAYS * 86400000) {
      return gpc || dnt ? 'denied' : null; // expired: ask again
    }
    return 'granted';
  }
  return gpc || dnt ? 'denied' : null;
}

export function readConsent() {
  if (typeof window === 'undefined') return null;
  const signal = browserPrivacySignal();
  return resolveConsent(memoryDecision || readStored(), { gpc: gpcSignal(), dnt: signal && !gpcSignal() });
}

export function hasAnalyticsConsent() {
  return readConsent() === 'granted';
}

export function saveConsent(analytics) {
  if (typeof window === 'undefined') return;
  const value = analytics === 'granted' ? 'granted' : 'denied';
  memoryDecision = { v: CONSENT_VERSION, analytics: value, gpc: gpcSignal(), at: new Date().toISOString() };
  try {
    window.localStorage.setItem(CONSENT_KEY, JSON.stringify(memoryDecision));
  } catch {
    // Storage blocked: the in-memory choice still applies in this tab.
  }

  // Withdrawing consent removes the cookies Google Analytics already set.
  if (value === 'denied') clearGaCookies();
  // Accepting creates the analytics id server-side. "No" always goes to the
  // server too: if an analytics cookie exists (an earlier yes, possibly under
  // an older banner version), what was recorded under it is erased; if not,
  // the call does nothing.
  recordDecision(value === 'granted' ? 'granted' : 'withdrawn');
  document.documentElement.setAttribute('data-consent', 'set');

  window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: value }));
}

export function openCookieSettings() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(OPEN_SETTINGS_EVENT));
}

function clearGaCookies() {
  try {
    const host = window.location.hostname;
    const domains = ['', host, `.${host}`, `.${host.replace(/^www\./, '')}`];
    document.cookie.split(';').forEach((entry) => {
      const name = entry.split('=')[0].trim();
      if (!/^_ga(_|$)|^_gid$|^_gat/.test(name)) return;
      domains.forEach((domain) => {
        document.cookie = `${name}=; Max-Age=0; path=/${domain ? `; domain=${domain}` : ''}`;
      });
    });
  } catch {
    // Best effort only.
  }
}

/**
 * Minimised acquisition data (P08): only the referring site's origin (no path
 * or query string, which can hold personal data) and a utm_source that looks
 * like a plain campaign label.
 */
export function referrerOrigin(referrer) {
  try {
    const url = new URL(String(referrer || ''));
    return /^https?:$/.test(url.protocol) ? url.origin : '';
  } catch {
    return '';
  }
}

export function safeUtmSource(value) {
  const utm = String(value || '').trim();
  return /^[a-z0-9][a-z0-9._-]{0,39}$/i.test(utm) ? utm : '';
}

export function minimisedAcquisition() {
  let utm = '';
  try {
    utm = new URLSearchParams(window.location.search).get('utm_source') || '';
  } catch {
    utm = '';
  }
  return { referrer: referrerOrigin(document.referrer), utmSource: safeUtmSource(utm) };
}

function setErasePending(pending) {
  try {
    if (pending) window.localStorage.setItem(ERASE_PENDING_KEY, '1');
    else window.localStorage.removeItem(ERASE_PENDING_KEY);
  } catch {
    // Best effort.
  }
}

function recordDecision(decision) {
  try {
    fetch('/api/analytics/consent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // How the visitor arrived becomes the first-touch source of a new id.
      body: JSON.stringify({ decision, bannerVersion: CONSENT_VERSION, ...minimisedAcquisition(), path: window.location.pathname }),
      keepalive: true,
      credentials: 'same-origin',
    })
      .then((res) => {
        // A withdrawal is only done once the server confirms the erasure (P05).
        if (decision === 'withdrawn') setErasePending(!res.ok);
      })
      .catch(() => {
        if (decision === 'withdrawn') setErasePending(true);
      });
  } catch {
    if (decision === 'withdrawn') setErasePending(true);
  }
}

// Browser-only setup: cross-tab sync and retrying an unfinished erasure.
if (typeof window !== 'undefined') {
  try {
    window.addEventListener('storage', (event) => {
      if (event.key !== CONSENT_KEY) return;
      try {
        memoryDecision = event.newValue ? JSON.parse(event.newValue) : null;
      } catch {
        memoryDecision = null;
      }
      const current = readConsent();
      if (current === 'denied') clearGaCookies();
      window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: current || 'denied' }));
    });
    if (window.localStorage.getItem(ERASE_PENDING_KEY) === '1') {
      setTimeout(() => recordDecision('withdrawn'), 3000);
    }
  } catch {
    // Best effort.
  }
}
