import crypto from 'crypto';
import {
  clearAdminSessionCookie,
  generateToken,
  setAdminSessionCookie,
  verifyAdmin,
} from '../../lib/authMiddleware';
import { enforceRateLimit, getClientIp } from '../../lib/rateLimit';

const ADMIN_USERNAME = process.env.ADMIN_USERNAME;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

function safeEqual(a, b) {
  const left = crypto.createHash('sha256').update(String(a || ''), 'utf8').digest();
  const right = crypto.createHash('sha256').update(String(b || ''), 'utf8').digest();
  return crypto.timingSafeEqual(left, right);
}

function sameOriginBrowserRequest(req) {
  const origin = req.headers.origin;
  if (!origin) return true;

  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().toLowerCase();
  const proto = String(req.headers['x-forwarded-proto'] || (process.env.NODE_ENV === 'production' ? 'https' : 'http'))
    .split(',')[0]
    .trim()
    .toLowerCase();
  if (!host || !['http', 'https'].includes(proto)) return false;

  try {
    return new URL(origin).origin.toLowerCase() === `${proto}://${host}`;
  } catch {
    return false;
  }
}

export default async function handler(req, res) {
  const { method } = req;
  res.setHeader('Cache-Control', 'no-store');

  if (!sameOriginBrowserRequest(req)) {
    return res.status(403).json({ success: false, message: 'Cross-site authentication request blocked' });
  }
  if (method === 'OPTIONS') return res.status(204).end();

  if (!ADMIN_USERNAME || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12 || !process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    console.error('[auth] Admin authentication environment variables are missing');
    return res.status(503).json({ success: false, message: 'Admin authentication is not configured' });
  }

  if (method === 'POST') {
    const ip = getClientIp(req);
    const allowed = await enforceRateLimit(req, res, {
      keyPrefix: 'admin_login',
      points: 5,
      duration: 15 * 60,
      blockDuration: 15 * 60,
      key: ip,
      message: 'Too many login attempts. Please try again later.',
    });
    if (!allowed) return;

    // Backstop across all IPs: there is one admin account, so even an
    // attacker with many addresses gets at most 30 guesses an hour.
    const allowedGlobally = await enforceRateLimit(req, res, {
      keyPrefix: 'admin_login_all',
      points: 30,
      duration: 60 * 60,
      key: 'all',
      message: 'Too many login attempts. Please try again later.',
    });
    if (!allowedGlobally) return;

    const { username, password } = req.body || {};
    if (typeof username !== 'string' || typeof password !== 'string' || !username || !password) {
      return res.status(400).json({ success: false, message: 'Username and password are required' });
    }
    if (username.length > 128 || password.length > 256) {
      return res.status(400).json({ success: false, message: 'Invalid credentials' });
    }

    const usernameOk = safeEqual(username, ADMIN_USERNAME);
    const passwordOk = safeEqual(password, ADMIN_PASSWORD);
    if (!usernameOk || !passwordOk) {
      return res.status(401).json({ success: false, message: 'Invalid username or password' });
    }

    const token = generateToken({ username: ADMIN_USERNAME, role: 'admin' }, '2h');
    setAdminSessionCookie(res, token, 2 * 60 * 60);

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      user: { username: ADMIN_USERNAME, role: 'admin' },
    });
  }

  if (method === 'GET') {
    const auth = verifyAdmin(req);
    if (!auth.valid) {
      return res.status(401).json({ success: false, message: auth.error || 'Invalid or expired session' });
    }
    return res.status(200).json({
      success: true,
      user: { username: auth.user.username, role: auth.user.role },
    });
  }

  if (method === 'DELETE') {
    clearAdminSessionCookie(res);
    return res.status(200).json({ success: true, message: 'Logged out' });
  }

  res.setHeader('Allow', ['GET', 'POST', 'DELETE']);
  return res.status(405).json({ success: false, message: `Method ${method} not allowed` });
}

// Small JSON bodies only: caps memory and CPU spent on oversized requests.
export const config = { api: { bodyParser: { sizeLimit: '64kb' } } };
