// lib/consent.js
// The visitor's analytics-cookie choice, kept in localStorage. Analytics is the
// only optional category on this site — there are no advertising cookies — so
// the choice is a single yes/no. Until the visitor says yes:
//   - Google Analytics is not loaded at all (pages/_app.js), and
//   - first-party analytics runs cookieless (lib/analyticsClient.js sends
//     consent: false and pages/api/analytics/track.js sets no cookies).
// Strictly necessary storage (login, cart, checkout) never waits for consent.
//
// Bump CONSENT_VERSION when the purposes change so everyone is asked again —
// and the matching `c.v===1` check in the inline script in pages/_document.js.

export const CONSENT_KEY = 'nidss_consent';
export const CONSENT_VERSION = 1;
export const CONSENT_EVENT = 'nidss:consent-change';
export const OPEN_SETTINGS_EVENT = 'nidss:open-cookie-settings';

/** 'granted' | 'denied' | null (not asked yet, or asked under an older version). */
export function readConsent() {
  if (typeof window === 'undefined') return null;
  try {
    const stored = JSON.parse(window.localStorage.getItem(CONSENT_KEY) || 'null');
    if (!stored || stored.v !== CONSENT_VERSION) return null;
    return stored.analytics === 'granted' ? 'granted' : 'denied';
  } catch {
    return null;
  }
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
