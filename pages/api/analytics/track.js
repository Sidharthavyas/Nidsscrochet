// pages/api/analytics/track.js
// ---------------------------------------------------------------------------
// Public, write-only analytics ingest. Always answers 204 so a blocked or
// failing analytics call can never surface as an error on the storefront.
//
// Two paths (docs/analytics-privacy-plan.md §2):
//   - consent: true  → one AnalyticsEvent row with the pseudonymous analytics
//     id, session id and first/last touch source.
//   - anything else  → no identifiers at all: the matching anonymous daily
//     counter (day + page + button + country) is incremented, and any old
//     analytics cookies are expired. That includes "added to bag" and
//     "checkout started" as bare counts; completed orders are not counted
//     here because the order records already hold them.
// No IP address, user agent string or customer identity is ever stored.
// ---------------------------------------------------------------------------

import connectDB from '../../../lib/mongodb';
import AnalyticsEvent, { EVENT_TYPES } from '../../../models/AnalyticsEvent';
import AnalyticsDailyCount, { AGGREGATE_METRICS } from '../../../models/AnalyticsDailyCount';
import Order from '../../../models/Order';
import {
  appendSetCookie,
  detectCountry,
  detectRegionAndCity,
  detectDevice,
  eraseCookieHeader,
  expireAnalyticsCookies,
  istDayKey,
  normaliseSource,
  readAnalyticsId,
  readCookie,
  resolveAnonymousIdentity,
  SESSION_COOKIE,
  VISITOR_COOKIE,
  sanitisePath,
  shouldSkipTracking,
} from '../../../lib/analytics';
import { enforceRateLimit } from '../../../lib/rateLimit';

const CONFIRMED_ORDER_STATUSES = new Set(['paid', 'processing', 'shipped', 'delivered']);
const CTA_RE = /^[a-z0-9_]{1,40}$/;

export const config = {
  api: {
    bodyParser: { sizeLimit: '4kb' },
  },
};

function readBody(req) {
  // sendBeacon posts a Blob — Next parses it when the content-type is JSON, but
  // some browsers send text/plain, so handle the string case too.
  const raw = req.body;
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(String(raw).slice(0, 4096));
  } catch {
    return {};
  }
}

function str(value, max) {
  if (value === null || value === undefined) return null;
  const out = String(value).trim().slice(0, max);
  return out || null;
}

// Product and collection slugs are lowercase words joined by hyphens. Anything
// else (random strings, spaces, symbols) is dropped instead of stored.
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
function slugOrNull(value) {
  const out = str(value, 120);
  return out && SLUG.test(out) ? out : null;
}

function cleanCta(value) {
  const cta = String(value || '').trim().toLowerCase();
  return CTA_RE.test(cta) ? cta : null;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).end();
  }

  try {
    const body = readBody(req);
    const type = String(body.type || '');
    if (!EVENT_TYPES.includes(type)) return res.status(204).end();

    const path = sanitisePath(body.path);
    if (shouldSkipTracking(req, path)) return res.status(204).end();

    // Bounded per IP: a real visitor sends a handful of events per minute.
    // Kept tight so a script can't flood the collection with fake events.
    const allowed = await enforceRateLimit(req, res, {
      keyPrefix: 'analytics_track',
      points: 150,
      duration: 300,
      message: 'Too many events.',
    });
    if (!allowed) return undefined; // enforceRateLimit already responded

    // An analytics id is only ever created by /api/analytics/consent, which
    // first saves the ConsentRecord (privacy audit P06). Without that cookie
    // the event is counted anonymously, like a no-consent visit.
    const consented = body.consent === true && Boolean(readCookie(req, VISITOR_COOKIE));
    const cta = cleanCta(body.cta);

    // ---- No consent: anonymous aggregate counter only ---------------------
    if (!consented) {
      if (readCookie(req, VISITOR_COOKIE) || readCookie(req, SESSION_COOKIE)) {
        expireAnalyticsCookies(res);
        // Keep the id only for the pending erasure (privacy audit P05), so a
        // withdrawal whose deletion failed can still be completed later.
        const leftoverId = readAnalyticsId(req);
        if (leftoverId) appendSetCookie(res, eraseCookieHeader(leftoverId));
      }
      if (!AGGREGATE_METRICS.includes(type)) return res.status(204).end();

      await connectDB();
      await AnalyticsDailyCount.updateOne(
        {
          day: istDayKey(),
          metric: type,
          path,
          productSlug: slugOrNull(body.productSlug),
          categorySlug: slugOrNull(body.categorySlug),
          cta,
          country: detectCountry(req),
        },
        { $inc: { count: 1 }, $setOnInsert: { createdAt: new Date() } },
        { upsert: true }
      );
      return res.status(204).end();
    }

    // ---- Consented: pseudonymous event row ---------------------------------
    const incomingSource = normaliseSource(req, body.referrer, body.utmSource);
    const identity = resolveAnonymousIdentity(req, res, incomingSource);

    await connectDB();

    const doc = {
      type,
      visitorId: identity.visitorId,
      sessionId: identity.sessionId,
      consented: true,
      path,
      productId: str(body.productId, 64),
      productSlug: slugOrNull(body.productSlug),
      productName: str(body.productName, 120),
      categorySlug: slugOrNull(body.categorySlug),
      cta,
      sourceGroup: identity.source.group,
      source: str(identity.source.name, 60) || 'Direct',
      referrerHost: str(incomingSource.referrerHost, 190),
      firstSourceGroup: identity.firstTouch.group,
      firstSource: str(identity.firstTouch.name, 60) || 'Unknown',
      utmSource: str(body.utmSource, 60),
      device: detectDevice(req.headers['user-agent']),
      country: detectCountry(req),
      ...detectRegionAndCity(req),
      value: 0,
    };

    // order_completed: the amount is read from the existing order record so
    // revenue can be attributed to a traffic source. Nothing about the
    // customer is copied across, and unconfirmed or test orders are ignored.
    if (type === 'order_completed') {
      const orderId = str(body.orderId, 100);
      if (!orderId) return res.status(204).end();

      const order = await Order.findOne({ orderId }).select('amount status isTest').lean();
      if (!order || order.isTest || !CONFIRMED_ORDER_STATUSES.has(order.status)) {
        return res.status(204).end();
      }

      doc.value = Math.max(0, Math.min(10_000_000, Number(order.amount) || 0));
      doc.dedupeKey = `order:${orderId}`;
    }

    try {
      await AnalyticsEvent.create(doc);
    } catch (error) {
      // 11000 = duplicate dedupeKey, i.e. this order was already recorded.
      if (error?.code !== 11000) throw error;
    }

    return res.status(204).end();
  } catch (error) {
    console.error('[analytics/track]', error?.message || error);
    // Never propagate analytics failures to the storefront.
    if (!res.headersSent) return res.status(204).end();
    return undefined;
  }
}
