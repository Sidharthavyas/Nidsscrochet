/**
 * lib/shipping.js
 * Single source of truth for shipping charges.
 *
 * Admin override: if ALL items have shipping_charges === 0 (explicitly set
 * in the admin), the whole order ships free, regardless of subtotal.
 *
 * Default tier (applied to discounted subtotal):
 *   < ₹500          → ₹80
 *   ₹500 – ₹799     → ₹50
 *   ≥ ₹800          → ₹0 (free)
 *
 * NOTE: shipping_charges === null means "use tier" (not set by admin).
 *       shipping_charges === 0   means "admin explicitly made it free".
 */
export function computeShipping(items, discountedSubtotal) {
  if (!items || items.length === 0) return 0;

  // If every item was explicitly marked free by admin → order ships free
  const allAdminFree = items.every((item) => item.shipping_charges === 0);
  if (allAdminFree) return 0;

  // Tiered default
  if (discountedSubtotal < 500) return 80;
  if (discountedSubtotal < 800) return 50;
  return 0;
}

/**
 * Lead time (working days before dispatch) — single source of truth.
 *
 * Every piece is crocheted to order, so the site-wide default is 7–14 days.
 * To override one product (e.g. a piece that is genuinely ready to ship), set
 * its `madeToOrderDays` in the database: 3 -> "1–3 working days",
 * 7 -> "3–7", 14 -> "7–14".
 */
export const DEFAULT_LEAD_MAX_DAYS = 14;

export function leadTimeFor(product) {
  const max = Number(product?.madeToOrderDays) > 0 ? Number(product.madeToOrderDays) : DEFAULT_LEAD_MAX_DAYS;
  const min = max <= 3 ? 1 : max <= 7 ? 3 : 7;
  return { min, max, text: `${min}–${max} working days` };
}

/** Same promise, worded for sentences on collection pages and llms.txt. */
export const LEAD_TIME_SENTENCE = 'Every piece is crocheted to order and dispatched from Mumbai in 7 to 14 working days';
