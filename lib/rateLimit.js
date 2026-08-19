import { RateLimiterMongo } from 'rate-limiter-flexible';
import connectDB from './mongodb';

const globalCache = global.__nidssRateLimiters || new Map();
if (!global.__nidssRateLimiters) global.__nidssRateLimiters = globalCache;

export function getClientIp(req) {
  // On Vercel, x-forwarded-for is supplied by the trusted edge proxy. Only use
  // the first address so a client cannot append arbitrary values to create keys.
  const forwarded = req.headers?.['x-forwarded-for'];
  const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  const ip = raw?.split(',')[0]?.trim() || req.socket?.remoteAddress || 'unknown';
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
