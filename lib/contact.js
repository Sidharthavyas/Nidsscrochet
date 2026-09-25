// lib/contact.js
// Single source of truth for the studio's WhatsApp contact. Every WhatsApp CTA,
// link and visible "message us at …" line should read from here so the number
// can never drift between pages again.

/** Digits only, country code first — the format wa.me expects. */
export const WHATSAPP_NUMBER = '917559456758';

/** Human-readable form for visible copy. */
export const WHATSAPP_DISPLAY = '+91 755 945 6758';

/** Default prefilled message for "start a custom order" CTAs. */
export const WHATSAPP_CUSTOM_ORDER_MESSAGE = "Hi Nidhi! I'd love to create a custom crochet piece.";

/**
 * Build a wa.me link to the studio, optionally with a prefilled message.
 *
 *   whatsappUrl()                       -> https://wa.me/917559456758
 *   whatsappUrl('Hi Nidhi!')            -> https://wa.me/917559456758?text=Hi%20Nidhi!
 */
export function whatsappUrl(message) {
  const base = `https://wa.me/${WHATSAPP_NUMBER}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}
