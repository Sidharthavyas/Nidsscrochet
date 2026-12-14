import crypto from 'crypto';

const TOKEN_RE = /^[A-Za-z0-9_-]{32,128}$/;

export function isValidOpaqueToken(token) {
  return typeof token === 'string' && TOKEN_RE.test(token);
}

export function createOrderAccessToken() {
  const token = crypto.randomBytes(32).toString('base64url');
  return { token, hash: hashOrderAccessToken(token) };
}

export function hashOrderAccessToken(token) {
  return crypto.createHash('sha256').update(String(token || '')).digest('hex');
}

export function getOrderAccessToken(req) {
  const value = req.headers?.['x-order-access-token'];
  const token = Array.isArray(value) ? value[0] : value || '';
  return isValidOpaqueToken(token) ? token : '';
}

export function getCheckoutToken(req) {
  const value = req.headers?.['x-checkout-token'];
  const token = Array.isArray(value) ? value[0] : value || '';
  return isValidOpaqueToken(token) ? token : '';
}

export function resolveCheckoutAccess(req) {
  const clientToken = getCheckoutToken(req);
  if (clientToken) {
    const hash = hashOrderAccessToken(clientToken);
    return { token: clientToken, hash, checkoutHash: hash, clientProvided: true };
  }

  const generated = createOrderAccessToken();
  return { ...generated, checkoutHash: undefined, clientProvided: false };
}

export function hasValidOrderAccess(req, order) {
  if (!order?.accessTokenHash) return false;
  const token = getOrderAccessToken(req);
  if (!token) return false;

  const actual = Buffer.from(hashOrderAccessToken(token), 'hex');
  const expected = Buffer.from(order.accessTokenHash, 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

/**
 * One mailbox, one spelling: drops '+tags' (a+1@x.com and a@x.com are the same
 * inbox) and, for Gmail, the dots Gmail ignores. Used only for coupon limits.
 */
export function canonicalEmail(email) {
  const lower = String(email || '').trim().toLowerCase();
  const at = lower.lastIndexOf('@');
  if (at < 1) return lower;
  let local = lower.slice(0, at).split('+')[0];
  let domain = lower.slice(at + 1);
  if (domain === 'googlemail.com') domain = 'gmail.com';
  if (domain === 'gmail.com') local = local.replace(/\./g, '');
  return `${local}@${domain}`;
}

/**
 * Key for 'once per customer' coupons. Keyed on the canonical email for guests
 * AND signed-in customers, so the same person cannot use a coupon once while
 * signed in and again as a guest, or again with a+1@ / a.b@ variants.
 */
export function makeCouponRedemptionKey(couponCode, userId, email) {
  const identity = `email:${canonicalEmail(email)}`;
  return crypto
    .createHash('sha256')
    .update(`${String(couponCode || '').trim().toUpperCase()}|${identity}`)
    .digest('hex');
}
