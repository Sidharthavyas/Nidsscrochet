import jwt from 'jsonwebtoken';

export const ADMIN_COOKIE_NAME = 'nidss_admin_session';
const JWT_SECRET = process.env.JWT_SECRET;
const MIN_JWT_SECRET_LENGTH = 32;
const JWT_ISSUER = 'nidsscrochet';
const JWT_AUDIENCE = 'nidsscrochet-admin';
const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function getCookie(req, name) {
  const raw = req.headers?.cookie || '';
  for (const part of raw.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

function getTokenFromRequest(req) {
  const authHeader = req.headers?.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return { token: authHeader.slice(7).trim(), source: 'bearer' };
  }
  const cookie = getCookie(req, ADMIN_COOKIE_NAME);
  return cookie ? { token: cookie, source: 'cookie' } : { token: null, source: null };
}

function requestIsSameOrigin(req) {
  const expectedHost = String(req.headers?.['x-forwarded-host'] || req.headers?.host || '').split(',')[0].trim().toLowerCase();
  const expectedProto = String(req.headers?.['x-forwarded-proto'] || (process.env.NODE_ENV === 'production' ? 'https' : 'http'))
    .split(',')[0]
    .trim()
    .toLowerCase();
  if (!expectedHost || !['http', 'https'].includes(expectedProto)) return false;

  const candidate = req.headers?.origin || req.headers?.referer;
  if (!candidate) return false;

  try {
    return new URL(candidate).origin.toLowerCase() === `${expectedProto}://${expectedHost}`;
  } catch {
    return false;
  }
}

export function verifyToken(req) {
  if (!JWT_SECRET || JWT_SECRET.length < MIN_JWT_SECRET_LENGTH) {
    return { valid: false, error: 'Server authentication is not configured securely' };
  }

  const { token, source } = getTokenFromRequest(req);
  if (!token) return { valid: false, error: 'No session provided' };
  if (token.length > 4096) return { valid: false, error: 'Invalid session' };

  try {
    const decoded = jwt.verify(token, JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    });
    return { valid: true, user: decoded, source };
  } catch (error) {
    if (error?.name === 'TokenExpiredError') return { valid: false, error: 'Session has expired' };
    return { valid: false, error: 'Invalid session' };
  }
}

export function verifyAdmin(req) {
  const auth = verifyToken(req);
  if (!auth.valid) return auth;
  if (auth.user?.role !== 'admin') return { valid: false, error: 'Admin access required' };

  // Cookie-authenticated state changes must originate from this same site.
  // Bearer auth remains available for explicit server-to-server/admin tooling.
  if (auth.source === 'cookie' && MUTATING_METHODS.has(String(req.method || '').toUpperCase())) {
    if (!requestIsSameOrigin(req)) {
      return { valid: false, error: 'Cross-site admin request blocked' };
    }
  }

  return auth;
}

export function requireAuth(handler) {
  return async (req, res) => {
    const auth = verifyToken(req);
    if (!auth.valid) {
      return res.status(401).json({ success: false, message: auth.error || 'Unauthorized' });
    }
    req.user = auth.user;
    return handler(req, res);
  };
}

export function generateToken(payload, expiresIn = '2h') {
  if (!JWT_SECRET || JWT_SECRET.length < MIN_JWT_SECRET_LENGTH) {
    throw new Error('JWT_SECRET must be configured with at least 32 characters');
  }
  return jwt.sign(payload, JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn,
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });
}

export function setAdminSessionCookie(res, token, maxAgeSeconds = 2 * 60 * 60) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/api; HttpOnly${secure}; SameSite=Strict; Max-Age=${maxAgeSeconds}`
  );
}

export function clearAdminSessionCookie(res) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${ADMIN_COOKIE_NAME}=; Path=/api; HttpOnly${secure}; SameSite=Strict; Max-Age=0`
  );
}
