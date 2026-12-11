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

export const CONSENT_KEY = 'nidss_consent';
export const CONSENT_VERSION = 2;
// Shown in ConsentRecord so a decision can be tied to the wording in force.
export const PRIVACY_POLICY_VERSION = '2026-12';
export const CONSENT_EVENT = 'nidss:consent-change';
export const OPEN_SETTINGS_EVENT = 'nidss:open-cookie-settings';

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
export function readConsent() {
  if (typeof window === 'undefined') return null;
  let stored = null;
  try {
    stored = JSON.parse(window.localStorage.getItem(CONSENT_KEY) || 'null');
  } catch {
    stored = null;
  }
  if (stored && stored.v === CONSENT_VERSION) return stored.analytics === 'granted' ? 'granted' : 'denied';
  return browserPrivacySignal() ? 'denied' : null;
}

export function hasAnalyticsConsent() {
  return readConsent() === 'granted';
}

export function saveConsent(analytics) {
  if (typeof window === 'undefined') return;
  const value = analytics === 'granted' ? 'granted' : 'denied';
  try {
    window.localStorage.setItem(
      CONSENT_KEY,
      JSON.stringify({ v: CONSENT_VERSION, analytics: value, at: new Date().toISOString() })
    );
  } catch {
    // Storage blocked: the choice still applies for this page view.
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

function recordDecision(decision) {
  try {
    let utmSource = '';
    try {
      utmSource = new URLSearchParams(window.location.search).get('utm_source') || '';
    } catch {
      utmSource = '';
    }
    fetch('/api/analytics/consent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // The referrer of this page load is how the visitor arrived: it becomes
      // the first-touch source of the new analytics id.
      body: JSON.stringify({ decision, referrer: document.referrer || '', utmSource, path: window.location.pathname }),
      keepalive: true,
      credentials: 'same-origin',
    }).catch(() => {});
  } catch {
    // Best effort; the browser-side choice still applies.
  }
}
