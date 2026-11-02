// pages/api/analytics/track.js
// ---------------------------------------------------------------------------
// Public, write-only analytics ingest. Always answers 204 so a blocked or
// failing analytics call can never surface as an error on the storefront.
//
// Privacy: stores no IP, no user agent string, no customer identity. With
// analytics consent the visitor/session ids are random values held in
// first-party httpOnly cookies. Without it (body.consent !== true) no cookie is
// read or set: each event gets throwaway ids, so views and clicks are still
// counted but visits can't be linked, and any old analytics cookies are expired.
// ---------------------------------------------------------------------------

import { randomBytes } from 'crypto';
import connectDB from '../../../lib/mongodb';
import AnalyticsEvent, { EVENT_TYPES } from '../../../models/AnalyticsEvent';
import Order from '../../../models/Order';
import {
  detectCountry,
  detectRegionAndCity,
  detectDevice,
  normaliseSource,
  resolveAnonymousIdentity,
  SESSION_COOKIE,
  VISITOR_COOKIE,
  sanitisePath,
  shouldSkipTracking,
} from '../../../lib/analytics';
import { enforceRateLimit } from '../../../lib/rateLimit';

const CONFIRMED_ORDER_STATUSES = new Set(['paid', 'processing', 'shipped', 'delivered']);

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

    const incomingSource = normaliseSource(req, body.referrer, body.utmSource);
    let identity;
    if (body.consent === true) {
      identity = resolveAnonymousIdentity(req, res, incomingSource);
    } else {
      identity = {
        visitorId: randomBytes(16).toString('hex'),
        sessionId: randomBytes(16).toString('hex'),
        source: incomingSource,
      };
      if (req.headers.cookie && /nidss_a[vs]=/.test(req.headers.cookie)) {
        res.setHeader('Set-Cookie', [VISITOR_COOKIE, SESSION_COOKIE].map(
          (name) => `${name}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
        ));
      }
    }
    const { visitorId, sessionId, source } = identity;

    await connectDB();

    const doc = {
      type,
      visitorId,
      sessionId,
      path,
      productId: str(body.productId, 64),
      productSlug: str(body.productSlug, 120),
      productName: str(body.productName, 120),
      categorySlug: str(body.categorySlug, 120),
      cta: str(body.cta, 40),
      sourceGroup: source.group,
      source: str(source.name, 60) || 'Direct',
      referrerHost: str(source.referrerHost, 190),
      device: detectDevice(req.headers['user-agent']),
      country: detectCountry(req),
      ...detectRegionAndCity(req),
      value: 0,
    };

    // order_completed: the amount is read from the existing order record so
    // revenue can be attributed to a traffic source. Nothing about the
    // customer is copied across, and unconfirmed orders are ignored.
    if (type === 'order_completed') {
      const orderId = str(body.orderId, 100);
      if (!orderId) return res.status(204).end();

      const order = await Order.findOne({ orderId }).select('amount status').lean();
      if (!order || !CONFIRMED_ORDER_STATUSES.has(order.status)) {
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