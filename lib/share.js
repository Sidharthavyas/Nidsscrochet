// lib/share.js
// What people see when a page is shared, and the "send a hint" message.

export const SHARE_WIDTH = 1200;
export const SHARE_HEIGHT = 630;

const CLOUDINARY = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(?:w_1000,q_82,f_auto\/)?(v\d+\/.+)$/;

/**
 * Product photos are tall, and WhatsApp, Instagram and Facebook crop previews
 * to a wide card, which cut off the top and bottom of the piece. This returns
 * the same photo, whole, on a wide card in the site's blush colour. A photo
 * that isn't a plain Cloudinary upload (or the homepage's resized version of
 * one) is returned unchanged.
 */
export function shareImage(url) {
  const match = CLOUDINARY.exec(String(url || ''));
  if (!match) return url || '';
  return `${match[1]}c_pad,b_rgb:f3e9e2,w_${SHARE_WIDTH},h_${SHARE_HEIGHT},f_jpg,q_auto/${match[2]}`;
}

/** The hint a visitor sends to the person they hope will give them this piece. */
export function hintFor(name, productUrl) {
  return {
    text: `If you ever wonder what to get me, I love this: ${name}, crocheted by hand by Nidsscrochet.`,
    url: `${productUrl}?utm_source=hint`,
  };
}
