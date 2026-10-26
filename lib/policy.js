// lib/policy.js
// Single source of truth for the shipping and returns policy. The visible page
// (pages/shipping-and-returns.js) and the product JSON-LD both read from here,
// because Google requires structured data to match the policy shoppers can see.
//
// Policy as confirmed by the owner (Oct 2026): every piece is made to order, so
// there are no change-of-mind returns. A piece that arrives damaged is replaced
// or refunded if it is reported on WhatsApp within DAMAGE_REPORT_HOURS of
// delivery with an unboxing photo or video.

import { SITE_URL } from './slug';

export const POLICY_PATH = '/shipping-and-returns';
export const POLICY_URL = `${SITE_URL}${POLICY_PATH}`;

export const DAMAGE_REPORT_HOURS = 48;

/** Typical courier time after dispatch, in days, within India. */
export const TRANSIT_DAYS = { min: 3, max: 7 };

/** Mirrors lib/shipping.js computeShipping(), in words. */
export const SHIPPING_RATES_SENTENCE =
  'Shipping is ₹80 on orders under ₹500, ₹50 on orders from ₹500 to ₹799, and free on orders from ₹800. Some pieces are marked free shipping on their product page.';

/**
 * schema.org MerchantReturnPolicy for Product offers. Change-of-mind returns
 * are not accepted, which is what Google's MerchantReturnNotPermitted means;
 * the damaged-item remedy is described on the linked page.
 */
export const merchantReturnPolicySchema = {
  '@type': 'MerchantReturnPolicy',
  applicableCountry: 'IN',
  returnPolicyCategory: 'https://schema.org/MerchantReturnNotPermitted',
  merchantReturnLink: POLICY_URL,
};
