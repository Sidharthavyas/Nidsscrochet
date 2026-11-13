// pages/api/admin/leads/ref-lookup.js
// Admin-only preview of what a WhatsApp reference code says (page, button,
// product, source, time) before a lead is saved. Codes older than 30 days are
// not matched. There is deliberately no public version of this endpoint.

import connectDB from '../../../../lib/mongodb';
import { withAdmin } from '../../../../lib/adminRoute';
import { lookupRefCode, normaliseRefCode } from '../../../../lib/leadServer';

export default withAdmin(['GET'], async (req, res) => {
  const code = normaliseRefCode(req.query.code);
  if (!code) return res.status(400).json({ success: false, message: 'That is not a valid reference code (format NC-XXXXXX).' });
  await connectDB();
  const found = await lookupRefCode(code);
  if (!found) return res.status(404).json({ success: false, message: `No website tap with ${code} in the last 30 days.` });
  return res.status(200).json({ success: true, data: { code, ...found } });
});
