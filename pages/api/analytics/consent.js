// pages/api/analytics/consent.js
// ---------------------------------------------------------------------------
// Records the visitor's analytics choice server-side (docs/analytics-privacy-plan.md §2).
//
//   granted   → mints the pseudonymous analytics id + session (cookies), with
//               first touch taken from the page the visitor arrived on, and
//               writes a ConsentRecord.
//   withdrawn → writes a ConsentRecord, DELETES every analytics event recorded
//               under that id, and expires the cookies immediately.
//
// A rejection by a visitor who never accepted needs no record: nothing about
// them exists. No IP, user agent or customer data is stored.
//
// Dec 2026 privacy-audit fixes:
//   P05 - a withdrawal answers 200 only once the erasure succeeded. If it
//         fails, the analytics cookies still stop (processing ends at once),
//         and the id is kept ONLY in ERASE_COOKIE, an httpOnly cookie read by
//         nothing but this endpoint, so the browser's automatic retry can
//         finish the erasure. It answers 503 so the browser knows to retry.
//   P06 - a "yes" gets its analytics id only if its ConsentRecord was saved,
//         and records the banner version the visitor actually saw.
// ---------------------------------------------------------------------------

import connectDB from '../../../lib/mongodb';
import AnalyticsEvent from '../../../models/AnalyticsEvent';
import ConsentRecord from '../../../models/ConsentRecord';
import {
  appendSetCookie,
  ERASE_COOKIE,
  eraseCookieHeader,
  expireAnalyticsCookies,
  normaliseSource,
  readAnalyticsId,
  readCookie,
  resolveAnonymousIdentity,
  sanitisePath,
  shouldSkipTracking,
} from '../../../lib/analytics';
import { enforceRateLimit } from '../../../lib/rateLimit';
import { CONSENT_VERSION, PRIVACY_POLICY_VERSION } from '../../../lib/consent';

const ID_RE = /^[a-f0-9]{32}$/;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).end();
  }

  try {
    const body = typeof req.body === 'object' && req.body ? req.body : {};
    const decision = body.decision === 'granted' ? 'granted' : 'withdrawn';

    const allowed = await enforceRateLimit(req, res, {
      keyPrefix: 'analytics_consent',
      points: 20,
      duration: 300,
      message: 'Too many requests.',
    });
    if (!allowed) return undefined;

    if (decision === 'withdrawn') {
      const pendingId = readCookie(req, ERASE_COOKIE);
      const analyticsId = readAnalyticsId(req) || (ID_RE.test(pendingId || '') ? pendingId : null);
      // Processing stops now, whatever happens to the erasure below.
      expireAnalyticsCookies(res);
      if (!analyticsId) return res.status(200).json({ erasure: 'nothing-to-erase' });
      try {
        await connectDB();
        await AnalyticsEvent.deleteMany({ visitorId: analyticsId });
        await ConsentRecord.create({
          analyticsId,
          decision: 'withdrawn',
          bannerVersion: CONSENT_VERSION,
          policyVersion: PRIVACY_POLICY_VERSION,
        });
      } catch (error) {
        console.error('[analytics/consent] erasure failed, will retry:', error?.message || error);
        appendSetCookie(res, eraseCookieHeader(analyticsId));
        return res.status(503).json({ erasure: 'pending' });
      }
      if (pendingId) appendSetCookie(res, eraseCookieHeader(''));
      return res.status(200).json({ erasure: 'complete' });
    }

    // Admin and excluded test browsers get no identity at all.
    if (shouldSkipTracking(req, sanitisePath(body.path))) return res.status(204).end();

    const identity = resolveAnonymousIdentity(req, res, normaliseSource(req, body.referrer, body.utmSource));
    const shownVersion = Number(body.bannerVersion);
    try {
      await connectDB();
      await ConsentRecord.create({
        analyticsId: identity.visitorId,
        decision: 'granted',
        // The banner version the visitor actually saw (falls back to current).
        bannerVersion: Number.isInteger(shownVersion) && shownVersion >= 1 && shownVersion <= CONSENT_VERSION
          ? shownVersion
          : CONSENT_VERSION,
        policyVersion: PRIVACY_POLICY_VERSION,
      });
    } catch (error) {
      // No proof of consent → no analytics id. The visitor's choice still
      // stands in the browser; GA is governed by it separately.
      console.error('[analytics/consent] consent record failed:', error?.message || error);
      res.removeHeader('Set-Cookie');
      return res.status(503).json({ recorded: false });
    }
    return res.status(204).end();
  } catch (error) {
    console.error('[analytics/consent]', error?.message || error);
    if (!res.headersSent) return res.status(204).end();
    return undefined;
  }
}
