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

export function makeCouponRedemptionKey(couponCode, userId, email) {
  const identity = userId ? `user:${userId}` : `email:${String(email || '').trim().toLowerCase()}`;
  return crypto
    .createHash('sha256')
    .update(`${String(couponCode || '').trim().toUpperCase()}|${identity}`)
    .digest('hex');
}
