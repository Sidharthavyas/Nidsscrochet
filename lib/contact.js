// lib/contact.js
// Single source of truth for the studio's WhatsApp contact. Every WhatsApp CTA,
// link and visible "message us at …" line should read from here so the number
// can never drift between pages again.

/** Digits only, country code first — the format wa.me expects. */
export const WHATSAPP_NUMBER = '917559456758';

/** Human-readable form for visible copy. */
export const WHATSAPP_DISPLAY = '+91 755 945 6758';

/**
 * The studio uses one number for WhatsApp and calls, so the phone values are
 * derived from WHATSAPP_NUMBER rather than typed out again.
 */
export const PHONE_DISPLAY = WHATSAPP_DISPLAY;
/** For href="tel:…" links — international format, no spaces. */
export const PHONE_HREF = `tel:+${WHATSAPP_NUMBER}`;
/** For JSON-LD "telephone" fields, e.g. +91-7559456758. */
export const PHONE_SCHEMA = `+${WHATSAPP_NUMBER.slice(0, 2)}-${WHATSAPP_NUMBER.slice(2)}`;

/** Default prefilled message for "start a custom order" CTAs. */
export const WHATSAPP_CUSTOM_ORDER_MESSAGE = "Hi Nidsscrochet! I'd love to create a custom crochet piece.";

/**
 * Build a wa.me link to the studio, optionally with a prefilled message.
 *
 *   whatsappUrl()                       -> https://wa.me/917559456758
 *   whatsappUrl('Hello!')               -> https://wa.me/917559456758?text=Hello!
 */
export function whatsappUrl(message) {
  const base = `https://wa.me/${WHATSAPP_NUMBER}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

/**
 * Business identity for legal pages (Terms of Sale, Privacy Policy) and the
 * homepage structured data. The Consumer Protection (E-Commerce) Rules 2020
 * expect the seller's geographic address.
 *
 * Nidsscrochet is run by Sidhartha and Nidhi together, but it is registered
 * (Udyam, IEC) as a sole proprietorship of Sidhartha Manoj Vyas, so the legal
 * owner and Grievance Officer is Sidhartha. The address must stay identical to
 * the Udyam and IEC records (Dec 2026).
 */
export const BUSINESS_OWNER = 'Sidhartha Manoj Vyas';
export const BUSINESS_TEAM = 'Sidhartha Manoj Vyas and Nidhi Tripathi';
export const BUSINESS_UDYAM = 'UDYAM-MH-17-0267011';
export const BUSINESS_ADDRESS_PARTS = {
  streetAddress: '01/7B, Lourds CHSL, Bldg No. B-7, Amol Nagar, Station Road, Juchandra',
  addressLocality: 'Naigaon East, Vasai-Virar',
  addressRegion: 'Maharashtra',
  postalCode: '401208',
  addressCountry: 'IN',
};
export const BUSINESS_ADDRESS =
  '01/7B, Lourds CHSL, Bldg No. B-7, Amol Nagar, Station Road, Juchandra, Naigaon East, Vasai-Virar, Palghar, Maharashtra 401208, India';
export const BUSINESS_EMAIL = 'business@nidsscrochet.in';
