// lib/testimonials.js
// Shared, client-safe helpers for general customer reviews (testimonials).
// No Node-only imports here — this file is used by pages as well as API routes.

export const TESTIMONIAL_LIMITS = {
  nameMax: 60,
  commentMin: 10,
  commentMax: 1000,
  orderIdMax: 100,
  photoMaxBytes: 3.5 * 1024 * 1024,
};

// How many reviews the homepage shows. The admin can feature at most this many
// so what is featured is exactly what appears.
export const MAX_FEATURED_TESTIMONIALS = 4;

// Aggregate numbers are hidden until there are enough reviews for them to mean
// something. Below this, the page simply shows the reviews themselves.
export const MIN_REVIEWS_FOR_STATS = 5;

export const TESTIMONIALS_PAGE_SIZE = 12;

// Stored text goes through lib/security sanitizeHTML, which returns HTML-escaped
// text. React escapes again on render, so decode the handful of entities that
// sanitizeHTML emits to avoid showing "&amp;" to customers.
export function displayText(value = '') {
  return String(value || '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, '\u00a0')
    .replace(/&amp;/g, '&');
}

// The only shape that ever leaves the server for public consumption. Anything
// not listed here (clerkUserId, order number, hashes, approval state) stays in
// the database.
export function toPublicTestimonial(doc) {
  if (!doc) return null;
  return {
    _id: String(doc._id),
    name: doc.name || '',
    rating: Number(doc.rating) || 0,
    comment: doc.comment || '',
    photoUrl: doc.photo?.url || null,
    verifiedPurchase: Boolean(doc.verifiedPurchase),
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : null,
  };
}

// Returns null when there are too few reviews to show honest aggregates.
export function summarizeRatings(count, average) {
  const total = Number(count) || 0;
  if (total < MIN_REVIEWS_FOR_STATS) return null;
  const avg = Math.round((Number(average) || 0) * 10) / 10;
  return { count: total, average: avg };
}
