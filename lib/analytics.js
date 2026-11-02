// lib/analytics.js
// ---------------------------------------------------------------------------
// Server-side helpers for the first-party analytics pipeline.
//
// Responsibilities:
//   1. Mint / read the two anonymous cookies (visitor + session)
//   2. Normalise a raw referrer into an AI / Search / Social / Direct bucket
//   3. Bucket the user agent into mobile / tablet / desktop
//   4. Decide whether a hit should be counted at all (admin, bots, /admin)
//
// No IP addresses, no user agents and no identifying data are persisted.
// ---------------------------------------------------------------------------

import crypto from 'crypto';
import { ADMIN_COOKIE_NAME } from './authMiddleware';

export const VISITOR_COOKIE = 'nidss_av';   // anonymous visitor  (180 days)
export const SESSION_COOKIE = 'nidss_as';   // anonymous session  (30 min sliding)

const VISITOR_MAX_AGE = 180 * 24 * 60 * 60; // 180 days
const SESSION_MAX_AGE = 30 * 60;            // 30 minutes

// ---------------------------------------------------------------------------
// Cookies
// ---------------------------------------------------------------------------

export function readCookie(req, name) {
  const raw = req.headers?.cookie || '';
  for (const part of raw.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

function newId() {
  return crypto.randomBytes(16).toString('hex'); // 32 chars, opaque
}

function isSafeId(value) {
  return typeof value === 'string' && /^[a-f0-9]{32}$/.test(value);
}

function serialiseCookie(name, value, maxAge) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly${secure}; SameSite=Lax; Max-Age=${maxAge}`;
}

/**
 * Returns { visitorId, sessionId, isNewSession } and queues Set-Cookie headers.
 * The session cookie also carries the first-touch source so that internal
 * navigations don't overwrite "came from ChatGPT" with "came from our own site".
 */
export function resolveAnonymousIdentity(req, res, incomingSource) {
  const existingVisitor = readCookie(req, VISITOR_COOKIE);
  const visitorId = isSafeId(existingVisitor) ? existingVisitor : newId();

  const rawSession = readCookie(req, SESSION_COOKIE) || '';
  // Session cookie format: <sessionId>.<sourceGroup>.<base64url source>
  const [maybeId, maybeGroup, maybeSource] = rawSession.split('.');

  const hasSession = isSafeId(maybeId);
  const sessionId = hasSession ? maybeId : newId();
  const isNewSession = !hasSession;

  let source = incomingSource;
  if (hasSession && maybeGroup) {
    // Keep the first-touch attribution for the life of the session, unless the
    // stored value was "direct" and we now have something better (e.g. the very
    // first hit was a same-origin prefetch).
    let storedName = 'Direct';
    try {
      storedName = maybeSource
        ? Buffer.from(maybeSource.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')
        : 'Direct';
    } catch {
      storedName = 'Direct';
    }
    const stored = { group: maybeGroup, name: storedName.slice(0, 60), referrerHost: null };
    source = stored.group === 'direct' && incomingSource.group !== 'direct' ? incomingSource : stored;
  }

  const encodedSource = Buffer.from(String(source.name || 'Direct'))
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  res.setHeader('Set-Cookie', [
    serialiseCookie(VISITOR_COOKIE, visitorId, VISITOR_MAX_AGE),
    serialiseCookie(SESSION_COOKIE, `${sessionId}.${source.group}.${encodedSource}`, SESSION_MAX_AGE),
  ]);

  return { visitorId, sessionId, isNewSession, source };
}

// ---------------------------------------------------------------------------
// Traffic source normalisation
// ---------------------------------------------------------------------------

// host fragment -> [group, display name]. Longest match wins.
const SOURCE_MAP = [
  // ----- AI assistants / answer engines -----
  ['chatgpt.com', ['ai', 'ChatGPT']],
  ['chat.openai.com', ['ai', 'ChatGPT']],
  ['openai.com', ['ai', 'ChatGPT']],
  ['oai.azure.com', ['ai', 'ChatGPT']],
  ['gemini.google.com', ['ai', 'Gemini']],
  ['bard.google.com', ['ai', 'Gemini']],
  ['aistudio.google.com', ['ai', 'Gemini']],
  ['perplexity.ai', ['ai', 'Perplexity']],
  ['claude.ai', ['ai', 'Claude']],
  ['anthropic.com', ['ai', 'Claude']],
  ['copilot.microsoft.com', ['ai', 'Copilot']],
  ['m365.cloud.microsoft', ['ai', 'Copilot']],
  ['grok.com', ['ai', 'Grok']],
  ['x.ai', ['ai', 'Grok']],
  ['meta.ai', ['ai', 'Meta AI']],
  ['deepseek.com', ['ai', 'DeepSeek']],
  ['mistral.ai', ['ai', 'Mistral']],
  ['chat.mistral.ai', ['ai', 'Mistral']],
  ['poe.com', ['ai', 'Poe']],
  ['you.com', ['ai', 'You.com']],
  ['phind.com', ['ai', 'Phind']],
  ['kagi.com', ['ai', 'Kagi']],
  ['huggingface.co', ['ai', 'Hugging Face']],
  ['copilot.cloud.microsoft', ['ai', 'Copilot']],

  // ----- Search engines -----
  ['google.', ['search', 'Google']],
  ['googleusercontent.com', ['search', 'Google']],
  ['bing.com', ['search', 'Bing']],
  ['msn.com', ['search', 'Bing']],
  ['yahoo.', ['search', 'Yahoo']],
  ['search.yahoo', ['search', 'Yahoo']],
  ['duckduckgo.com', ['search', 'DuckDuckGo']],
  ['ecosia.org', ['search', 'Ecosia']],
  ['search.brave.com', ['search', 'Brave']],
  ['yandex.', ['search', 'Yandex']],
  ['baidu.com', ['search', 'Baidu']],
  ['qwant.com', ['search', 'Qwant']],
  ['startpage.com', ['search', 'Startpage']],
  ['ask.com', ['search', 'Ask']],
  ['naver.com', ['search', 'Naver']],

  // ----- Social -----
  ['instagram.com', ['social', 'Instagram']],
  ['l.instagram.com', ['social', 'Instagram']],
  ['facebook.com', ['social', 'Facebook']],
  ['l.facebook.com', ['social', 'Facebook']],
  ['fb.com', ['social', 'Facebook']],
  ['fb.me', ['social', 'Facebook']],
  ['pinterest.', ['social', 'Pinterest']],
  ['pin.it', ['social', 'Pinterest']],
  ['whatsapp.com', ['social', 'WhatsApp']],
  ['wa.me', ['social', 'WhatsApp']],
  ['youtube.com', ['social', 'YouTube']],
  ['youtu.be', ['social', 'YouTube']],
  ['twitter.com', ['social', 'X (Twitter)']],
  ['t.co', ['social', 'X (Twitter)']],
  ['x.com', ['social', 'X (Twitter)']],
  ['threads.net', ['social', 'Threads']],
  ['threads.com', ['social', 'Threads']],
  ['linkedin.com', ['social', 'LinkedIn']],
  ['lnkd.in', ['social', 'LinkedIn']],
  ['reddit.com', ['social', 'Reddit']],
  ['tiktok.com', ['social', 'TikTok']],
  ['snapchat.com', ['social', 'Snapchat']],
  ['t.me', ['social', 'Telegram']],
  ['telegram.', ['social', 'Telegram']],
  ['quora.com', ['social', 'Quora']],
];

// utm_source values worth honouring when a referrer is missing (in-app browsers
// and AI clients frequently strip the Referer header entirely).
const UTM_MAP = [
  ['chatgpt', ['ai', 'ChatGPT']],
  ['openai', ['ai', 'ChatGPT']],
  ['gemini', ['ai', 'Gemini']],
  ['bard', ['ai', 'Gemini']],
  ['perplexity', ['ai', 'Perplexity']],
  ['claude', ['ai', 'Claude']],
  ['copilot', ['ai', 'Copilot']],
  ['grok', ['ai', 'Grok']],
  ['google', ['search', 'Google']],
  ['bing', ['search', 'Bing']],
  ['yahoo', ['search', 'Yahoo']],
  ['duckduckgo', ['search', 'DuckDuckGo']],
  ['instagram', ['social', 'Instagram']],
  ['ig', ['social', 'Instagram']],
  ['facebook', ['social', 'Facebook']],
  ['pinterest', ['social', 'Pinterest']],
  ['whatsapp', ['social', 'WhatsApp']],
  ['youtube', ['social', 'YouTube']],
  ['linkedin', ['social', 'LinkedIn']],
  ['tiktok', ['social', 'TikTok']],
  ['twitter', ['social', 'X (Twitter)']],
];

function hostOf(value) {
  if (!value || typeof value !== 'string') return null;
  try {
    const url = new URL(value.trim());
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    return url.hostname.toLowerCase().replace(/^www\./, '').slice(0, 190);
  } catch {
    return null;
  }
}

function selfHost(req) {
  const raw = String(req.headers?.['x-forwarded-host'] || req.headers?.host || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  return raw.replace(/^www\./, '').split(':')[0];
}

/**
 * Normalise a referrer (plus optional utm_source) into a stable bucket.
 * Never invents a source — an unknown external host becomes "Other" and the
 * original host is preserved alongside it.
 */
export function normaliseSource(req, referrer, utmSource) {
  const host = hostOf(referrer);
  const own = selfHost(req);

  // Same-site navigation carries no acquisition information.
  if (host && own && (host === own || host.endsWith(`.${own}`))) {
    return { group: 'direct', name: 'Direct', referrerHost: null, internal: true };
  }

  if (host) {
    let best = null;
    for (const [fragment, [group, name]] of SOURCE_MAP) {
      if (host === fragment || host.includes(fragment)) {
        if (!best || fragment.length > best.fragment.length) best = { fragment, group, name };
      }
    }
    if (best) return { group: best.group, name: best.name, referrerHost: host };
    return { group: 'other', name: 'Other', referrerHost: host };
  }

  const utm = String(utmSource || '').toLowerCase().trim().slice(0, 60);
  if (utm) {
    for (const [fragment, [group, name]] of UTM_MAP) {
      if (utm === fragment || utm.includes(fragment)) {
        return { group, name, referrerHost: null };
      }
    }
    return { group: 'other', name: 'Other', referrerHost: null };
  }

  return { group: 'direct', name: 'Direct', referrerHost: null };
}

// ---------------------------------------------------------------------------
// Device + country
// ---------------------------------------------------------------------------

const TABLET_RE = /ipad|tablet|playbook|silk|(android(?!.*mobile))/i;
const MOBILE_RE = /android.+mobile|iphone|ipod|windows phone|blackberry|bb10|opera mini|iemobile|mobile safari/i;

export function detectDevice(userAgent) {
  const ua = String(userAgent || '');
  if (TABLET_RE.test(ua)) return 'tablet';
  if (MOBILE_RE.test(ua)) return 'mobile';
  return 'desktop';
}

// Only geo headers already provided by the hosting edge — we never look up IPs.
export function detectCountry(req) {
  const raw =
    req.headers?.['x-vercel-ip-country'] ||
    req.headers?.['cf-ipcountry'] ||
    req.headers?.['x-country-code'] ||
    '';
  const code = String(Array.isArray(raw) ? raw[0] : raw).trim().toUpperCase();
  return /^[A-Z]{2}$/.test(code) ? code : null;
}

/**
 * State/region code and city from Vercel's geolocation headers. Vercel derives
 * these from the visitor's IP at its edge; only the resulting place names are
 * kept, never the IP. City arrives URL-encoded ("New%20Delhi").
 */
export function detectRegionAndCity(req) {
  const header = (name) => {
    const raw = req.headers?.[name];
    return String(Array.isArray(raw) ? raw[0] : raw || '').trim();
  };
  const region = header('x-vercel-ip-country-region').toUpperCase();
  let city = header('x-vercel-ip-city');
  try {
    city = decodeURIComponent(city);
  } catch {
    // keep the raw value
  }
  city = city.replace(/[^\p{L}\p{M}\s.'-]/gu, '').trim().slice(0, 80);
  return {
    region: /^[A-Z0-9]{1,8}$/.test(region) ? region : null,
    city: city || null,
  };
}

// ---------------------------------------------------------------------------
// Should this hit be recorded?
// ---------------------------------------------------------------------------

const BOT_RE =
  /bot|crawler|spider|crawling|slurp|bingpreview|headlesschrome|puppeteer|playwright|lighthouse|pagespeed|gtmetrix|monitor|uptime|curl\/|wget|python-requests|node-fetch|axios\/|postman|semrush|ahrefs|mj12|dotbot|petalbot|dataforseo|screaming frog|gptbot|oai-searchbot|claudebot|perplexitybot|google-extended|ccbot|bytespider|amazonbot|applebot|facebookexternalhit|whatsapp\/|vercel|preview/i;

/**
 * Skips: bots, admin sessions, and anything under /admin.
 * Storefront traffic from a signed-in *customer* is still real traffic and is
 * counted — only identified admin/internal activity is excluded.
 */
export function shouldSkipTracking(req, path) {
  const ua = String(req.headers?.['user-agent'] || '');
  if (!ua || BOT_RE.test(ua)) return true;
  if (req.headers?.['sec-purpose']?.includes('prefetch')) return true;
  if (req.headers?.purpose === 'prefetch' || req.headers?.['x-moz'] === 'prefetch') return true;
  if (readCookie(req, ADMIN_COOKIE_NAME)) return true;              // logged-in admin
  if (String(path || '').startsWith('/admin')) return true;         // admin screens
  return false;
}

// ---------------------------------------------------------------------------
// Path sanitisation
// ---------------------------------------------------------------------------

/**
 * Keeps the pathname only. Query strings are dropped so we never accidentally
 * persist tokens, emails or order access params that appear in URLs.
 */
export function sanitisePath(input) {
  const raw = String(input || '/').trim();
  const withoutQuery = raw.split('?')[0].split('#')[0];
  if (!withoutQuery.startsWith('/')) return '/';
  return withoutQuery.replace(/[^\w\-./%[\]]/g, '').slice(0, 300) || '/';
}

// '1' is the rolling last 24 hours, reported hour by hour.
export const RANGE_DAYS = { '1': 1, '7': 7, '30': 30, '90': 90 };

export function resolveRange(value) {
  const key = String(value || '30');
  return RANGE_DAYS[key] || 30;
}