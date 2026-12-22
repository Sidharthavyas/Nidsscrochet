import mongoose from 'mongoose';

/**
 * models/AnalyticsDailyCount.js
 * ---------------------------------------------------------------------------
 * Anonymous aggregate counters for visitors who have NOT accepted analytics
 * (rejected, ignored or never chose). One document per day + metric + page +
 * button + country, holding only a number.
 *
 * Deliberately absent: visitor/session ids, timestamps finer than the IST day,
 * city, device, referrer, user agent, IP. Counts cannot be linked to a person
 * or to each other. See docs/analytics-privacy-plan.md §2.
 */

export const AGGREGATE_METRICS = [
  'page_view',
  'product_view',
  'collection_view',
  'whatsapp_click',
  'instagram_click',
  'call_click',
  'add_to_cart',
  'checkout_started',
];

const AnalyticsDailyCountSchema = new mongoose.Schema(
  {
    day: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ }, // IST calendar day
    metric: { type: String, required: true, enum: AGGREGATE_METRICS },
    path: { type: String, default: '/', maxlength: 300 },
    productSlug: { type: String, default: null, maxlength: 120 },
    categorySlug: { type: String, default: null, maxlength: 120 },
    cta: { type: String, default: null, maxlength: 40 },
    country: { type: String, default: null, maxlength: 2 },
    count: { type: Number, default: 0, min: 0 },
    // Set once when the counter is created; drives the expiry index below.
    createdAt: { type: Date, default: null },
  },
  { versionKey: false }
);

AnalyticsDailyCountSchema.index(
  { day: 1, metric: 1, path: 1, productSlug: 1, categorySlug: 1, cta: 1, country: 1 },
  { unique: true }
);
AnalyticsDailyCountSchema.index({ metric: 1, day: 1 });
// Counters older than about 13 months are deleted automatically, so junk rows
// sent by a script cannot pile up forever (same horizon as AnalyticsEvent).
AnalyticsDailyCountSchema.index({ createdAt: 1 }, { expireAfterSeconds: 400 * 24 * 60 * 60 });

export default mongoose.models.AnalyticsDailyCount ||
  mongoose.model('AnalyticsDailyCount', AnalyticsDailyCountSchema);
