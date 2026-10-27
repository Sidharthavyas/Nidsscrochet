/**
 * lib/shipping.js
 * Single source of truth for shipping charges. Checkout (CartContext and the
 * create-order / create-cod APIs), product JSON-LD, FAQs, the Shipping &
 * Returns page and llms.txt all read the tiers below — change them only here.
 * Google Merchant Center has the same tiers typed in by hand: update it too.
 *
 * Admin override: if ALL items have shipping_charges === 0 (explicitly set
 * in the admin), the whole order ships free, regardless of subtotal.
 *
 * Default tier (applied to the discounted subtotal), from Oct 2026:
 *   < ₹500            → ₹70
 *   ₹500 – ₹1,599     → ₹60
 *   ≥ ₹1,600          → ₹0 (free)
 *
 * NOTE: shipping_charges === null means "use tier" (not set by admin).
 *       shipping_charges === 0   means "admin explicitly made it free".
 */
export const SHIPPING_TIERS = [
  { below: 500, charge: 70 },
  { below: 1600, charge: 60 },
];
export const FREE_SHIPPING_FROM = SHIPPING_TIERS[SHIPPING_TIERS.length - 1].below;

/** Tier charge for a subtotal, ignoring per-product overrides. */
export function tierShippingFor(subtotal) {
  const tier = SHIPPING_TIERS.find((t) => subtotal < t.below);
  return tier ? tier.charge : 0;
}

export function computeShipping(items, discountedSubtotal) {
  if (!items || items.length === 0) return 0;

  // If every item was explicitly marked free by admin → order ships free
  const allAdminFree = items.every((item) => item.shipping_charges === 0);
  if (allAdminFree) return 0;

  return tierShippingFor(discountedSubtotal);
}

const rupees = (n) => `₹${n.toLocaleString('en-IN')}`;

/** The tiers in words, for FAQs, policy pages and llms.txt. */
export const SHIPPING_RATES_SENTENCE =
  `Shipping is ${rupees(SHIPPING_TIERS[0].charge)} on orders under ${rupees(SHIPPING_TIERS[0].below)}, ` +
  `${rupees(SHIPPING_TIERS[1].charge)} on orders from ${rupees(SHIPPING_TIERS[0].below)} to ${rupees(FREE_SHIPPING_FROM - 1)}, ` +
  `and free on orders of ${rupees(FREE_SHIPPING_FROM)} or more.`;

/**
 * Lead time (working days before dispatch) — single source of truth.
 *
 * Every piece is crocheted to order, so the site-wide default is 7–14 days.
 * To override one product (e.g. a piece that is genuinely ready to ship), set
 * its `madeToOrderDays` in the database: 3 -> "1–3 working days",
 * 7 -> "3–7", 14 -> "7–14".
 */
export const DEFAULT_LEAD_MAX_DAYS = 14;

/**
 * The making-time choices offered in the admin product form. `value` is what
 * is stored in Product.madeToOrderDays ('' = the 7–14 day default).
 */
export const MAKING_TIME_OPTIONS = [
  { value: '', label: 'Standard — 7 to 14 working days' },
  { value: '3', label: 'Quick — 1 to 3 working days' },
  { value: '7', label: 'Short — 3 to 7 working days' },
  { value: '21', label: 'Long — 14 to 21 working days' },
];
export const ALLOWED_MAKING_DAYS = [3, 7, 14, 21];

export function leadTimeFor(product) {
  const max = Number(product?.madeToOrderDays) > 0 ? Number(product.madeToOrderDays) : DEFAULT_LEAD_MAX_DAYS;
  const min = max <= 3 ? 1 : max <= 7 ? 3 : max <= 14 ? 7 : 14;
  return { min, max, text: `${min}–${max} working days` };
}

/** Same promise, worded for sentences on collection pages and llms.txt. */
export const LEAD_TIME_SENTENCE = 'Every piece is crocheted to order and dispatched from Mumbai in 7 to 14 working days';
