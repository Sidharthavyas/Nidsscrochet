// pages/api/admin/internal-traffic.js
// Admin-only: exclude THIS browser from analytics (and Google Analytics), or
// stop excluding it. Sets a first-party cookie on the site; no IP address or
// fingerprint is used. Scope: only the browser the admin clicks it in —
// other devices and other people are not affected.

import { INTERNAL_COOKIE } from '../../../lib/analytics';
import { audit } from '../../../models/AuditLog';
import connectDB from '../../../lib/mongodb';
import { withAdmin } from '../../../lib/adminRoute';

const ONE_YEAR = 365 * 86400;

export default withAdmin(['GET', 'POST'], async (req, res, { actor }) => {
  if (req.method === 'GET') {
    const excluded = /(?:^|;\s*)nidss_internal=1(?:;|$)/.test(req.headers.cookie || '');
    return res.status(200).json({ success: true, excluded });
  }

  const exclude = req.body?.exclude === true;
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  // Not HttpOnly on purpose: the storefront reads it to skip Google Analytics.
  res.setHeader(
    'Set-Cookie',
    exclude
      ? `${INTERNAL_COOKIE}=1; Path=/; SameSite=Lax; Max-Age=${ONE_YEAR}${secure}`
      : `${INTERNAL_COOKIE}=; Path=/; SameSite=Lax; Max-Age=0${secure}`
  );
  await connectDB();
  await audit(actor, exclude ? 'analytics.exclude_browser' : 'analytics.include_browser', 'browser');
  return res.status(200).json({ success: true, excluded: exclude });
});
