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
import { SHIPPING_RATES_SENTENCE as TIER_SENTENCE, SHIPPING_TIERS, calendarDays, leadTimeFor } from './shipping';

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
 * before payment (website checkout delivers within India only, and the site
 * never suggests buying from abroad through checkout). Payment, as confirmed by
 * the owner (Dec 2026): bank transfer in the customer's own currency through
 * the studio's international receiving account (Infinity), with details sent
 * with the WhatsApp quote. A card payment link (Cashfree) is planned: flip
 * INTERNATIONAL_CARD_LINK_LIVE to true only once it is actually working. The countries are where orders and Search Console
 * demand come from (UAE converts best; orders shipped to the USA and Saudi
 * Arabia). They are examples, not a promise that every route is available,
 * which is why the copy says we confirm the country first. The detail page is
 * pages/international.js.
 */
export const INTERNATIONAL_PATH = '/international';
export const INTERNATIONAL_COUNTRIES = [
  { code: 'AE', name: 'the UAE', note: 'Dubai, Abu Dhabi, Sharjah and across the Emirates' },
  { code: 'US', name: 'the USA', note: 'Plushies and gifts shipped to homes across the United States' },
  { code: 'CA', name: 'Canada', note: 'Toronto, Vancouver, Calgary and across Canada' },
  { code: 'AU', name: 'Australia', note: 'Sydney, Melbourne, Brisbane and across Australia' },
  { code: 'SA', name: 'Saudi Arabia', note: 'Riyadh, Jeddah, Dammam and other cities' },
  { code: 'SG', name: 'Singapore', note: 'Anywhere in Singapore' },
];
/** Set to true only once the international card payment link is live. */
export const INTERNATIONAL_CARD_LINK_LIVE = false;

/** Currencies customers can pay in by local-style bank transfer (check against the receiving account). */
// GBP and EUR also work, but are not advertised: see the EU/UK note in lib/internationalMarkets.js.
export const INTERNATIONAL_TRANSFER_CURRENCIES = ['USD', 'CAD', 'AUD', 'SGD'];

/** How customers abroad pay, in one sentence, shared by every page. */
export const INTERNATIONAL_PAYMENT_SENTENCE = INTERNATIONAL_CARD_LINK_LIVE
  ? `With your quote we send secure payment details: pay by bank transfer in your own currency (${INTERNATIONAL_TRANSFER_CURRENCIES.join(', ')} and more), or by international card through a secure payment link.`
  : `With your quote we send secure payment details, and you pay by bank transfer in your own currency (${INTERNATIONAL_TRANSFER_CURRENCIES.join(', ')} and more), much like paying someone at home.`;

export const INTERNATIONAL_EXAMPLE_COUNTRIES = INTERNATIONAL_COUNTRIES.map((c) => c.name);
export const INTERNATIONAL_COUNTRY_CODES = INTERNATIONAL_COUNTRIES.map((c) => c.code);

export const INTERNATIONAL_ORDER_SENTENCE =
  `Yes. Customers outside India — for example in ${INTERNATIONAL_EXAMPLE_COUNTRIES.slice(0, -1).join(', ')} or ${INTERNATIONAL_EXAMPLE_COUNTRIES.at(-1)} — can order on WhatsApp at ${WHATSAPP_DISPLAY}. We confirm that we can ship to your country and quote the shipping cost before you pay. ${INTERNATIONAL_PAYMENT_SENTENCE} Website checkout delivers within India only.`;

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

const days = (minValue, maxValue) => ({
  '@type': 'ServicePeriod',
  duration: { '@type': 'QuantitativeValue', minValue, maxValue, unitCode: 'DAY' },
});

/** Store-wide delivery in India for the Organization: one condition per tier in lib/shipping.js. */
export const shippingServiceSchema = {
  '@type': 'ShippingService',
  name: 'Standard delivery in India',
  description: SHIPPING_RATES_SENTENCE,
  fulfillmentType: 'https://schema.org/FulfillmentTypeDelivery',
  handlingTime: days(calendarDays(leadTimeFor().min), calendarDays(leadTimeFor().max)),
  shippingConditions: [...SHIPPING_TIERS, { charge: 0 }].map((tier, i) => ({
    '@type': 'ShippingConditions',
    shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'IN' },
    orderValue: {
      '@type': 'MonetaryAmount',
      currency: 'INR',
      minValue: i === 0 ? 0 : SHIPPING_TIERS[i - 1].below,
      ...(tier.below && { maxValue: tier.below - 0.01 }),
    },
    shippingRate: { '@type': 'MonetaryAmount', value: tier.charge, currency: 'INR' },
    transitTime: days(TRANSIT_DAYS.min, TRANSIT_DAYS.max),
  })),
};
