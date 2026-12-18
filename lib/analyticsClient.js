// lib/analyticsClient.js
// ---------------------------------------------------------------------------
// Tiny client for the first-party analytics endpoint.
//
// Design notes:
//   - fire-and-forget: never blocks a render, never surfaces an error
//   - sendBeacon when available so navigating away doesn't lose the hit
//   - the browser sends nothing identifying: path, referrer, utm_source only
//   - without analytics consent the server keeps only anonymous daily counts;
//     with consent it mints the pseudonymous ids in httpOnly cookies
//   - a browser excluded from the admin panel ("nidss_internal" cookie) sends nothing
// ---------------------------------------------------------------------------

import { WHATSAPP_NUMBER } from './contact';
import { hasAnalyticsConsent, minimisedAcquisition } from './consent';

const ENDPOINT = '/api/analytics/track';

let firstHitSent = false;

const INTERNAL_COOKIE = 'nidss_internal';

/** True in a browser the admin excluded from analytics (admin panel toggle). */
export function isInternalBrowser() {
  try {
    return document.cookie.split(';').some((part) => part.trim() === `${INTERNAL_COOKIE}=1`);
  } catch {
    return false;
  }
}

function isTrackablePage(path) {
  if (typeof path !== 'string') return false;
  if (typeof document !== 'undefined' && isInternalBrowser()) return false;
  if (path.startsWith('/admin')) return false; // never count internal screens
  if (path.startsWith('/api/')) return false;
  return true;
}

/**
 * "Only once" guard for checkout_started, order_completed and GA purchase, so
 * a refresh doesn't inflate the funnel. These keys exist only for analytics,
 * so they go into sessionStorage only with analytics consent (privacy audit
 * P02); without it the guard lives in memory for this page load.
 */
const claimedInMemory = new Set();
function claimOnce(key) {
  if (claimedInMemory.has(key)) return false;
  claimedInMemory.add(key);
  if (!hasAnalyticsConsent()) return true;
  try {
    if (window.sessionStorage.getItem(key)) return false;
    window.sessionStorage.setItem(key, '1');
    return true;
  } catch {
    return true; // storage blocked — better to send than to lose the event
  }
}

// ---------------------------------------------------------------------------
// GA4 mirror
// ---------------------------------------------------------------------------
// The same funnel steps are also sent to Google Analytics as GA4 ecommerce
// events, so revenue can be broken down by channel and country there (where
// Search Console data can be joined). gtag is loaded afterInteractive in
// _app.js, so an event fired before it exists waits briefly instead of being
// dropped. Prices are INR.

const GA_CURRENCY = 'INR';

function sendGa(name, params = {}, attempt = 0) {
  if (typeof window === 'undefined') return;
  if (!isTrackablePage(window.location.pathname)) return;
  // Checked on every attempt, so a withdrawal (in any tab) stops queued sends.
  if (!hasAnalyticsConsent()) return;

  if (typeof window.gtag === 'function') {
    try {
      window.gtag('event', name, params);
    } catch {
      // Analytics must never break the storefront.
    }
    return;
  }
  if (attempt < 10) setTimeout(() => sendGa(name, params, attempt + 1), 500);
}

const toAmount = (value) => {
  const number = parseFloat(String(value ?? '').replace(/[^\d.]/g, ''));
  return Number.isFinite(number) ? Math.round(number * 100) / 100 : 0;
};

/**
 * GA4 `purchase`, sent from the order confirmation page once the order has
 * loaded (it carries the amount). transaction_id lets GA4 drop duplicates and
 * the session guard stops a refresh from sending it twice. Cash-on-delivery
 * orders are included and tagged payment_type: 'cod' — they are orders placed,
 * not money received.
 */
export function trackPurchase(order) {
  if (!order?.orderId) return;
  if (['pending', 'failed', 'cancelled', 'refunded'].includes(order.status)) return;
  // Don't use up the once-only guard when GA may not send it.
  if (!hasAnalyticsConsent()) return;
  const id = String(order.orderId).slice(0, 100);
  if (!claimOnce(`nidss:ga-purchase:${id}`)) return;

  sendGa('purchase', {
    transaction_id: id,
    // GA4 "value" is merchandise after discounts, excluding shipping, which is
    // reported separately (order.amount already includes shipping).
    value: Math.max(0, Math.round((toAmount(order.amount) - toAmount(order.shippingCharges)) * 100) / 100),
    currency: order.currency || GA_CURRENCY,
    shipping: toAmount(order.shippingCharges),
    ...(order.couponCode ? { coupon: String(order.couponCode).slice(0, 50) } : {}),
    payment_type: order.paymentMethod === 'cod' ? 'cod' : 'online',
    items: (Array.isArray(order.items) ? order.items : []).slice(0, 50).map((item) => ({
      item_id: String(item.productId || item.name || '').slice(0, 100),
      item_name: String(item.name || '').slice(0, 100),
      price: toAmount(item.price),
      quantity: Number(item.quantity) || 1,
    })),
  });
}

export function trackEvent(type, payload = {}) {
  if (typeof window === 'undefined' || !type) return;

  const path = payload.path || window.location.pathname;
  if (!isTrackablePage(path)) return;

  // Only the referring site's origin and a plain utm_source label leave the
  // browser (privacy audit P08); full URLs can carry personal data.
  const acquisition = minimisedAcquisition();
  const body = {
    // The referrer is only meaningful on the entry hit of a visit
    referrer: firstHitSent ? '' : acquisition.referrer,
    utmSource: acquisition.utmSource,
    // Without analytics consent the server records the event cookielessly.
    consent: hasAnalyticsConsent(),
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
  if (type === 'product_view') {
    // view_item is sent by the product page itself (trackViewItem), which has
    // the real catalogue ID and price; the path only carries the slug.
  }

  // Funnel milestones derived from the route — no storefront page edits needed.
  if (clean === '/checkout' && claimOnce('nidss:ck')) {
    trackEvent('checkout_started', { path: clean });
    sendGa('begin_checkout', { currency: GA_CURRENCY });
  }
}

export function trackOrderCompleted(orderId) {
  if (!orderId) return;
  const id = String(orderId).slice(0, 100);
  if (!claimOnce(`nidss:oc:${id}`)) return;
  trackEvent('order_completed', { path: '/order-success', orderId: id });
}

/**
 * GA4 view_item from the product page. item_id is the catalogue _id, the same
 * ID used by add_to_cart, purchase and the Merchant Center feed.
 */
export function trackViewItem({ productId, productName, category, price } = {}) {
  if (!productId) return;
  const unitPrice = toAmount(price);
  sendGa('view_item', {
    currency: GA_CURRENCY,
    value: unitPrice,
    items: [{
      item_id: String(productId).slice(0, 100),
      item_name: String(productName || '').slice(0, 100),
      ...(category ? { item_category: String(category).slice(0, 100) } : {}),
      price: unitPrice,
      quantity: 1,
    }],
  });
}

export function trackAddToCart({ productId, productSlug, productName, price, quantity = 1 } = {}) {
  trackEvent('add_to_cart', {
    productId: productId ? String(productId).slice(0, 64) : null,
    productSlug: productSlug ? String(productSlug).slice(0, 120) : null,
    productName: productName ? String(productName).slice(0, 120) : null,
  });

  const unitPrice = toAmount(price);
  const qty = Number(quantity) || 1;
  sendGa('add_to_cart', {
    currency: GA_CURRENCY,
    value: Math.round(unitPrice * qty * 100) / 100,
    items: [{
      item_id: String(productId || productSlug || '').slice(0, 100),
      item_name: String(productName || '').slice(0, 100),
      price: unitPrice,
      quantity: qty,
    }],
  });
}
// ---------------------------------------------------------------------------
// Contact taps (WhatsApp / Instagram / call)
// ---------------------------------------------------------------------------
// Most custom orders start on the site and finish on WhatsApp, so a tap on a
// contact link is the closest thing the website has to a "lead". These are
// detected from the link itself, so no storefront button needs editing.


const INSTAGRAM_HANDLE = 'nidsscrochet';

/**
 * Returns 'whatsapp_click' | 'instagram_click' | 'call_click' | null.
 * Only links that reach the studio count — the "share this product on
 * WhatsApp" button (wa.me/?text=…) goes to the visitor's friends, not to
 * Nidhi, so it is deliberately ignored.
 */
export function classifyContactHref(href) {
  const value = String(href || '').trim().toLowerCase();
  if (!value) return null;

  if (value.startsWith('tel:')) {
    return value.replace(/\D/g, '').endsWith(WHATSAPP_NUMBER.slice(-10)) ? 'call_click' : null;
  }

  if (
    value.includes(`wa.me/${WHATSAPP_NUMBER}`) ||
    value.includes(`wa.me/+${WHATSAPP_NUMBER}`) ||
    ((value.includes('whatsapp.com/send') || value.startsWith('whatsapp://send')) &&
      value.includes(`phone=${WHATSAPP_NUMBER}`))
  ) {
    return 'whatsapp_click';
  }

  if (
    (value.includes('instagram.com/') && value.includes(INSTAGRAM_HANDLE)) ||
    value.includes(`ig.me/m/${INSTAGRAM_HANDLE}`)
  ) {
    return 'instagram_click';
  }

  return null;
}

// Every WhatsApp/Instagram/call link carries an explicit data-cta identifier
// (e.g. "floating_button", "product_page_button"). Links without one are
// recorded as "unlabelled" — placement is never guessed from the URL.
const CTA_RE = /^[a-z0-9_]{1,40}$/;

function ctaOf(anchor) {
  try {
    const value = anchor?.closest?.('[data-cta]')?.getAttribute('data-cta') || '';
    return CTA_RE.test(value) ? value : 'unlabelled';
  } catch {
    return 'unlabelled';
  }
}

let lastContact = { key: '', at: 0 };

export function trackContactClick(type, anchor) {
  if (typeof window === 'undefined' || !type) return;
  if (isInternalBrowser()) return;

  const path = window.location.pathname;
  const cta = ctaOf(anchor);

  // A double tap (or the click firing on both an icon and its link) should
  // count once.
  const key = `${type}|${path}|${cta}`;
  const now = Date.now();
  if (lastContact.key === key && now - lastContact.at < 2000) return;
  lastContact = { key, at: now };

  const { type: _viewType, ...context } = describeView(path);
  trackEvent(type, { ...context, path, cta });
  // A tap on a WhatsApp link, not a confirmed enquiry or order.
  sendGa(type, { cta, page_path: path });
}
