import { RateLimiterMongo } from 'rate-limiter-flexible';
import connectDB from './mongodb';

const globalCache = global.__nidssRateLimiters || new Map();
if (!global.__nidssRateLimiters) global.__nidssRateLimiters = globalCache;

const headerValue = (req, name) => {
  const value = req.headers?.[name];
  return String(Array.isArray(value) ? value[0] : value || '').trim();
};

/**
 * The visitor's real IP, for rate-limit keys.
 *
 * The site runs on Render behind Cloudflare (both www.nidsscrochet.in and the
 * onrender.com hostname pass through Cloudflare). Cloudflare sets
 * CF-Connecting-IP itself and overwrites any value a client sends, so it is
 * the trustworthy source. The FIRST X-Forwarded-For entry is whatever the
 * client typed (tested Dec 2026: a forged value got a fresh rate-limit
 * allowance), so it is never used. If CF-Connecting-IP is missing, the LAST
 * X-Forwarded-For entry is used, because that one is appended by the proxy
 * directly in front of the app, not by the client.
 */
export function getClientIp(req) {
  const cf = headerValue(req, 'cf-connecting-ip');
  if (cf) return cf.slice(0, 128);

  const forwarded = headerValue(req, 'x-forwarded-for')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  const ip = forwarded[forwarded.length - 1] || req.socket?.remoteAddress || 'unknown';
  return String(ip).slice(0, 128);
}

async function getLimiter({ keyPrefix, points, duration, blockDuration = 0 }) {
  const mongooseInstance = await connectDB();
  const storeClient = mongooseInstance.connection;
  const cacheKey = `${keyPrefix}:${points}:${duration}:${blockDuration}`;
  if (globalCache.has(cacheKey)) return globalCache.get(cacheKey);

  const limiter = new RateLimiterMongo({
    storeClient,
    keyPrefix: `rl_${keyPrefix}`,
    points,
    duration,
    blockDuration,
  });
  globalCache.set(cacheKey, limiter);
  return limiter;
}

export async function enforceRateLimit(req, res, options) {
  const {
    keyPrefix,
    points,
    duration,
    blockDuration = 0,
    key = getClientIp(req),
    message = 'Too many requests. Please try again later.',
  } = options;

  try {
    const limiter = await getLimiter({ keyPrefix, points, duration, blockDuration });
    const result = await limiter.consume(String(key).slice(0, 256));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, result.remainingPoints ?? 0)));
    return true;
  } catch (error) {
    if (typeof error?.msBeforeNext === 'number') {
      const retryAfter = Math.max(1, Math.ceil(error.msBeforeNext / 1000));
      res.setHeader('Retry-After', String(retryAfter));
      res.status(429).json({ success: false, message });
      return false;
    }

    // Security-sensitive endpoints fail closed if the distributed limiter cannot
    // reach MongoDB. This avoids silently falling back to per-instance memory.
    console.error('[rate-limit] Distributed limiter unavailable:', error?.message || error);
    res.status(503).json({ success: false, message: 'Service temporarily unavailable. Please retry shortly.' });
    return false;
  }
}
