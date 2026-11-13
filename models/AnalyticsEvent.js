import mongoose from 'mongoose';

/**
 * models/AnalyticsEvent.js
 * ---------------------------------------------------------------------------
 * First-party, privacy-conscious event log that powers the admin Overview tab.
 *
 * Deliberately NOT stored:
 *   - IP addresses
 *   - user agents (only a coarse mobile/tablet/desktop bucket)
 *   - Clerk user ids, emails, names, order customer data
 *
 * `visitorId` / `sessionId` are opaque random values minted server-side and
 * kept in first-party httpOnly cookies. They are not derived from anything
 * identifying, so they cannot be reversed back to a person.
 *
 * Everything is one collection so the dashboard can be produced with a small
 * number of aggregations instead of many models/APIs.
 */

export const EVENT_TYPES = [
  'page_view',
  'product_view',
  'collection_view',
  'add_to_cart',
  'checkout_started',
  'order_completed',
  // Off-site enquiries — a tap on a WhatsApp / Instagram / call link that leads
  // to Nidhi. Most custom orders are agreed and paid over WhatsApp, so these
  // are the website's real "lead" events.
  'whatsapp_click',
  'instagram_click',
  'call_click',
];

// Event types that represent a visitor reaching out to the studio directly.
export const CONTACT_EVENT_TYPES = ['whatsapp_click', 'instagram_click', 'call_click'];

// Any of these count towards "page views" — a product page view is still a
// page view, we just store the more specific type so funnels stay honest.
export const VIEW_EVENT_TYPES = ['page_view', 'product_view', 'collection_view'];

export const SOURCE_GROUPS = ['ai', 'search', 'social', 'direct', 'other'];

// How long raw events are retained. Keeps storage bounded and is well past the
// 90-day dashboard window. Override with ANALYTICS_RETENTION_DAYS if needed.
const RETENTION_DAYS = Math.max(
  100,
  Math.min(1000, parseInt(process.env.ANALYTICS_RETENTION_DAYS, 10) || 400)
);

const AnalyticsEventSchema = new mongoose.Schema(
  {
    type: { type: String, required: true, enum: EVENT_TYPES, index: true },

    // Anonymous identifiers (opaque, random, cookie-backed)
    visitorId: { type: String, required: true, maxlength: 64, index: true },
    sessionId: { type: String, required: true, maxlength: 64, index: true },

    // Where it happened
    path: { type: String, default: '', trim: true, maxlength: 300 },

    // Product / collection context (only when applicable)
    productId: { type: String, default: null, maxlength: 64 },
    productSlug: { type: String, default: null, maxlength: 120 },
    productName: { type: String, default: null, maxlength: 120 },
    categorySlug: { type: String, default: null, maxlength: 120 },

    // Where on the page a contact link was tapped (e.g. "product page",
    // "footer"). Only set on contact events.
    cta: { type: String, default: null, maxlength: 40 },

    // Normalised acquisition data (first touch of the session)
    sourceGroup: { type: String, default: 'direct', enum: SOURCE_GROUPS, index: true },
    source: { type: String, default: 'Direct', maxlength: 60 },
    referrerHost: { type: String, default: null, maxlength: 190 },

    device: { type: String, default: 'desktop', enum: ['mobile', 'tablet', 'desktop'] },
    country: { type: String, default: null, maxlength: 2, uppercase: true },
    // Coarse location from Vercel's edge headers (Oct 2026+): ISO 3166-2
    // subdivision code (e.g. MH) and city name. No IP address is stored.
    region: { type: String, default: null, maxlength: 8 },
    city: { type: String, default: null, maxlength: 80 },

    // ---- Consented measurement (Nov 2026+) --------------------------------
    // Rows written after the privacy-first change always have consented: true.
    // Older rows lack the field: they come from the earlier method, and those
    // from 26 Oct 2026 until the change include one-row-per-event visitors who
    // had not consented (see docs/analytics-privacy-plan.md). Not rewritten.
    consented: { type: Boolean },
    // First touch: the source of this browser's first consented session,
    // carried on every event. "unknown" when it was never recorded.
    firstSourceGroup: { type: String, maxlength: 20 },
    firstSource: { type: String, maxlength: 60 },
    utmSource: { type: String, maxlength: 60 },
    // Optional WhatsApp enquiry reference (random, encodes nothing). Only on
    // whatsapp_click events from consented visitors.
    refCode: { type: String, maxlength: 12 },

    // Only used by order_completed (order value in INR). Never customer data.
    value: { type: Number, default: 0, min: 0, max: 10_000_000 },
    // Lets order_completed be idempotent without storing anything identifying.
    // No default: the field is simply absent on every other event type, which
    // is what keeps the unique index below from colliding on null.
    dedupeKey: { type: String, maxlength: 120 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// ---------------------------------------------------------------------------
// Indexes — every dashboard aggregation starts with a createdAt range match.
// ---------------------------------------------------------------------------
// A single-field index is traversable in either direction, so the TTL index on
// { createdAt: 1 } at the bottom of this block already serves descending range
// scans. No separate { createdAt: -1 } index is needed.
AnalyticsEventSchema.index({ type: 1, createdAt: -1 });
AnalyticsEventSchema.index({ createdAt: -1, visitorId: 1 });
AnalyticsEventSchema.index({ type: 1, productSlug: 1, createdAt: -1 });
AnalyticsEventSchema.index({ type: 1, productId: 1, createdAt: -1 });
AnalyticsEventSchema.index({ type: 1, categorySlug: 1, createdAt: -1 });
AnalyticsEventSchema.index({ sourceGroup: 1, createdAt: -1 });
AnalyticsEventSchema.index(
  { refCode: 1 },
  { unique: true, partialFilterExpression: { refCode: { $type: 'string' } } }
);
AnalyticsEventSchema.index({ consented: 1, createdAt: -1 });
AnalyticsEventSchema.index(
  { dedupeKey: 1 },
  { unique: true, partialFilterExpression: { dedupeKey: { $type: 'string' } } }
);

// TTL cleanup
AnalyticsEventSchema.index({ createdAt: 1 }, { expireAfterSeconds: RETENTION_DAYS * 86400 });

export default mongoose.models.AnalyticsEvent ||
  mongoose.model('AnalyticsEvent', AnalyticsEventSchema);