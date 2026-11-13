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
// ---------------------------------------------------------------------------

import connectDB from '../../../lib/mongodb';
import AnalyticsEvent from '../../../models/AnalyticsEvent';
import ConsentRecord from '../../../models/ConsentRecord';
import {
  expireAnalyticsCookies,
  normaliseSource,
  readAnalyticsId,
  resolveAnonymousIdentity,
  sanitisePath,
  shouldSkipTracking,
} from '../../../lib/analytics';
import { enforceRateLimit } from '../../../lib/rateLimit';
import { CONSENT_VERSION, PRIVACY_POLICY_VERSION } from '../../../lib/consent';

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
      const analyticsId = readAnalyticsId(req);
      expireAnalyticsCookies(res);
      if (analyticsId) {
        await connectDB();
        await Promise.all([
          ConsentRecord.create({
            analyticsId,
            decision: 'withdrawn',
            bannerVersion: CONSENT_VERSION,
            policyVersion: PRIVACY_POLICY_VERSION,
          }),
          AnalyticsEvent.deleteMany({ visitorId: analyticsId }),
        ]);
      }
      return res.status(204).end();
    }

    // Admin and excluded test browsers get no identity at all.
    if (shouldSkipTracking(req, sanitisePath(body.path))) return res.status(204).end();

    const identity = resolveAnonymousIdentity(req, res, normaliseSource(req, body.referrer, body.utmSource));
    await connectDB();
    await ConsentRecord.create({
      analyticsId: identity.visitorId,
      decision: 'granted',
      bannerVersion: CONSENT_VERSION,
      policyVersion: PRIVACY_POLICY_VERSION,
    });
    return res.status(204).end();
  } catch (error) {
    console.error('[analytics/consent]', error?.message || error);
    if (!res.headersSent) return res.status(204).end();
    return undefined;
  }
}
