/**
 * lib/shipping.js
 * Single source of truth for shipping charges. Checkout (CartContext and the
 * create-order / create-cod APIs), product JSON-LD, FAQs, the Shipping &
 * Returns page and llms.txt all read the tiers below — change them only here.
 * Google Merchant Center has the same tiers typed in by hand: update it too.
 *
 * Admin overrides (Dec 2026, so checkout matches what the product page, its
 * JSON-LD and the Merchant feed advertise for that product):
 *   - every item overridden to 0            → order ships free;
 *   - every item has an override (0 or more) → the highest override (one parcel);
 *   - some items use the tier                → the tier for the subtotal, but
 *     never less than the highest positive override in the cart.
 * A one-item cart therefore always pays exactly what its page shows.
 *
 * Default tier (applied to the pre-coupon item subtotal), from Oct 2026:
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

/** An item's admin override as a number, or null when it uses the tier. */
export function shippingOverride(item) {
  const raw = item?.shipping_charges;
  if (raw === null || raw === undefined || raw === '') return null;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

/** Shipping advertised for one product on its own (page, JSON-LD, feed). */
export function shippingForProduct(product, price) {
  return shippingOverride(product) ?? tierShippingFor(price);
}

export function computeShipping(items, subtotal) {
  if (!items || items.length === 0) return 0;

  const overrides = items.map(shippingOverride);
  if (overrides.every((v) => v === 0)) return 0;

  const highestOverride = Math.max(0, ...overrides.filter((v) => v !== null));
  if (overrides.every((v) => v !== null)) return highestOverride;

  return Math.max(tierShippingFor(subtotal), highestOverride);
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

/**
 * Working days as calendar days for structured data: Google's handlingTime
 * counts every day ("DAY"), and 14 working days can be 20 on the calendar.
 */
export const calendarDays = (workingDays) => Math.ceil((workingDays * 7) / 5);
