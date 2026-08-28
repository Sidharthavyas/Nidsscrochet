// lib/analyticsClient.js
// ---------------------------------------------------------------------------
// Tiny client for the first-party analytics endpoint.
//
// Design notes:
//   - fire-and-forget: never blocks a render, never surfaces an error
//   - sendBeacon when available so navigating away doesn't lose the hit
//   - the browser sends nothing identifying: path, referrer, utm_source only
//   - all identity (visitor/session) is minted server-side in httpOnly cookies
// ---------------------------------------------------------------------------

const ENDPOINT = '/api/analytics/track';

let firstHitSent = false;

function isTrackablePage(path) {
  if (typeof path !== 'string') return false;
  if (path.startsWith('/admin')) return false; // never count internal screens
  if (path.startsWith('/api/')) return false;
  return true;
}

function getUtmSource() {
  try {
    return new URLSearchParams(window.location.search).get('utm_source') || '';
  } catch {
    return '';
  }
}

/**
 * Session-scoped "only once" guard. Used for checkout_started and
 * order_completed so a refresh doesn't inflate the funnel.
 */
function claimOnce(key) {
  try {
    if (window.sessionStorage.getItem(key)) return false;
    window.sessionStorage.setItem(key, '1');
    return true;
  } catch {
    return true; // storage blocked — better to send than to lose the event
  }
}

export function trackEvent(type, payload = {}) {
  if (typeof window === 'undefined' || !type) return;

  const path = payload.path || window.location.pathname;
  if (!isTrackablePage(path)) return;

  const body = {
    // document.referrer is only meaningful on the entry hit of a visit
    referrer: firstHitSent ? '' : document.referrer || '',
    utmSource: getUtmSource(),
    ...payload,
    type,
    path,
  };
  firstHitSent = true;

  try {
    const serialised = JSON.stringify(body);

    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([serialised], { type: 'application/json' });
      if (navigator.sendBeacon(ENDPOINT, blob)) return;
    }

    fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: serialised,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Analytics must never break the storefront.
  }
}

/**
 * Works out which view event a pathname represents, so product and collection
 * views need no changes inside the storefront pages themselves.
 */
export function describeView(path) {
  const clean = String(path || '/').split('?')[0].split('#')[0];
  const segments = clean.split('/').filter(Boolean);

  if (segments[0] === 'product' && segments[1]) {
    return { type: 'product_view', productSlug: decodeURIComponent(segments[1]).slice(0, 120) };
  }
  if (segments[0] === 'collections' && segments[1]) {
    return { type: 'collection_view', categorySlug: decodeURIComponent(segments[1]).slice(0, 120) };
  }
  return { type: 'page_view' };
}

export function trackPageView(path) {
  const clean = String(path || '/').split('?')[0];
  const { type, ...context } = describeView(clean);
  trackEvent(type, { ...context, path: clean });

  // Funnel milestones derived from the route — no storefront page edits needed.
  if (clean === '/checkout' && claimOnce('nidss:ck')) {
    trackEvent('checkout_started', { path: clean });
  }
}

export function trackOrderCompleted(orderId) {
  if (!orderId) return;
  const id = String(orderId).slice(0, 100);
  if (!claimOnce(`nidss:oc:${id}`)) return;
  trackEvent('order_completed', { path: '/order-success', orderId: id });
}

export function trackAddToCart({ productId, productSlug, productName } = {}) {
  trackEvent('add_to_cart', {
    productId: productId ? String(productId).slice(0, 64) : null,
    productSlug: productSlug ? String(productSlug).slice(0, 120) : null,
    productName: productName ? String(productName).slice(0, 120) : null,
  });
}