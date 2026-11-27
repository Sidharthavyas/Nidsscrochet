// lib/analyticsSourceQuality.js
// "Visit quality by source" for the admin Overview: how sessions from each
// source behave (pages per visit, time on site, WhatsApp taps, add to cart),
// plus a closer look at ChatGPT, whose session count alone cannot tell real
// shoppers from AI agents that browse the site on a user's behalf.
//
// Uses only what the event log already stores (no IP, no user agent), so the
// "agent-like" flag is a timing heuristic, not a verdict: many pages opened
// faster than a person could read them.

import AnalyticsEvent, { CONTACT_EVENT_TYPES, VIEW_EVENT_TYPES } from '../models/AnalyticsEvent';

// A session counts as agent-like when it opened at least this many pages
// at under this many seconds per page.
const AGENT_MIN_PAGES = 4;
const AGENT_MAX_SECONDS_PER_PAGE = 3;
// Time on site is capped per session so one tab left open all day cannot
// swamp the average.
const MAX_SESSION_SECONDS = 30 * 60;
const MAX_SOURCES = 8;

const pct = (part, whole) => (whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0);
const round1 = (n) => Math.round(n * 10) / 10;

function classify(session) {
  const seconds = Math.min(
    MAX_SESSION_SECONDS,
    Math.max(0, (new Date(session.last) - new Date(session.first)) / 1000)
  );
  const acted = session.contacts > 0 || session.carts > 0;
  return {
    ...session,
    seconds,
    method: session.consented === true ? 'consented' : 'earlier',
    agentLike: session.views >= AGENT_MIN_PAGES && seconds / session.views < AGENT_MAX_SECONDS_PER_PAGE,
    engaged: acted || (session.views >= 2 && seconds >= 10),
    singlePage: session.views <= 1 && !acted,
  };
}

function summarise(sessions) {
  const n = sessions.length;
  const count = (fn) => sessions.filter(fn).length;
  const sum = (fn) => sessions.reduce((total, s) => total + fn(s), 0);
  return {
    sessions: n,
    consentedSessions: count((s) => s.method === 'consented'),
    pagesPerSession: n ? round1(sum((s) => s.views) / n) : 0,
    avgSeconds: n ? Math.round(sum((s) => s.seconds) / n) : 0,
    engagedPct: pct(count((s) => s.engaged), n),
    singlePagePct: pct(count((s) => s.singlePage), n),
    agentLikePct: pct(count((s) => s.agentLike), n),
    whatsappSessions: count((s) => s.contacts > 0),
    cartSessions: count((s) => s.carts > 0),
    taggedPct: pct(count((s) => Boolean(s.utm)), n),
    desktopPct: pct(count((s) => s.device === 'desktop'), n),
  };
}

function topCounts(values, limit) {
  const counts = new Map();
  for (const value of values) counts.set(value, (counts.get(value) || 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([name, sessions]) => ({ name, sessions }));
}

/**
 * @param {object} eventWindow  the same Mongo match the rest of the summary uses
 * @returns {Promise<{ rule: object, rows: object[], chatgpt: object | null }>}
 */
export async function buildSourceQuality(eventWindow) {
  const raw = await AnalyticsEvent.aggregate([
    { $match: eventWindow },
    { $sort: { createdAt: 1 } },
    {
      $group: {
        _id: '$sessionId',
        source: { $first: '$source' },
        group: { $first: '$sourceGroup' },
        landing: { $first: '$path' },
        device: { $first: '$device' },
        country: { $first: '$country' },
        first: { $min: '$createdAt' },
        last: { $max: '$createdAt' },
        views: { $sum: { $cond: [{ $in: ['$type', VIEW_EVENT_TYPES] }, 1, 0] } },
        carts: { $sum: { $cond: [{ $eq: ['$type', 'add_to_cart'] }, 1, 0] } },
        contacts: { $sum: { $cond: [{ $in: ['$type', CONTACT_EVENT_TYPES] }, 1, 0] } },
        consented: { $max: '$consented' },
        utm: { $max: '$utmSource' },
      },
    },
  ]).allowDiskUse(true);

  const sessions = raw.map(classify);

  const bySource = new Map();
  for (const session of sessions) {
    const key = session.source || 'Direct';
    if (!bySource.has(key)) bySource.set(key, { group: session.group, list: [] });
    bySource.get(key).list.push(session);
  }

  const rows = [...bySource.entries()]
    .map(([source, { group, list }]) => ({ source, group, ...summarise(list) }))
    .sort((a, b) => b.sessions - a.sessions)
    .slice(0, MAX_SOURCES);

  const chatgptSessions = sessions.filter((s) => s.source === 'ChatGPT');
  const chatgpt = chatgptSessions.length
    ? {
        byMethod: ['consented', 'earlier'].map((method) => ({
          method,
          ...summarise(chatgptSessions.filter((s) => s.method === method)),
        })),
        landingPages: topCounts(chatgptSessions.map((s) => s.landing || '/'), 8),
        countries: topCounts(chatgptSessions.map((s) => s.country || 'Unknown'), 6),
      }
    : null;

  return {
    rule: { agentMinPages: AGENT_MIN_PAGES, agentMaxSecondsPerPage: AGENT_MAX_SECONDS_PER_PAGE },
    rows,
    chatgpt,
  };
}
