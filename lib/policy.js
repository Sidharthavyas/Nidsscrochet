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
import { WHATSAPP_DISPLAY } from './contact';
import { SHIPPING_RATES_SENTENCE as TIER_SENTENCE } from './shipping';

export const POLICY_PATH = '/shipping-and-returns';
export const POLICY_URL = `${SITE_URL}${POLICY_PATH}`;

export const DAMAGE_REPORT_HOURS = 48;

/** Typical courier time after dispatch, in days, within India. */
export const TRANSIT_DAYS = { min: 3, max: 7 };

/** The live shipping tiers in words (from lib/shipping.js), plus the per-piece exception. */
export const SHIPPING_RATES_SENTENCE =
  `${TIER_SENTENCE} Some pieces are marked free shipping on their product page.`;

/**
 * International orders are taken on WhatsApp, with shipping quoted per country
 * before payment (website checkout delivers within India only). The markets
 * named are the countries Search Console showed searching for these products
 * in Oct 2026; they are examples, not a promise that every route is available,
 * which is why the sentence says Nidhi confirms the country first.
 */
export const INTERNATIONAL_EXAMPLE_COUNTRIES = ['the USA', 'the UK', 'Canada', 'Australia', 'the UAE', 'Germany'];
export const INTERNATIONAL_COUNTRY_CODES = ['US', 'GB', 'CA', 'AU', 'AE', 'DE'];

export const INTERNATIONAL_ORDER_SENTENCE =
  `Yes. Customers outside India — for example in ${INTERNATIONAL_EXAMPLE_COUNTRIES.slice(0, -1).join(', ')} or ${INTERNATIONAL_EXAMPLE_COUNTRIES.at(-1)} — can order on WhatsApp at ${WHATSAPP_DISPLAY}. Nidhi confirms that she can ship to your country and quotes the shipping cost before you pay. Website checkout delivers within India only.`;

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
