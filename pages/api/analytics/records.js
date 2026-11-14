// pages/api/analytics/records.js
// Admin-only drill-down behind the WhatsApp KPIs: the individual taps from
// visitors who accepted analytics (time, page, button, product, sources,
// country), plus the anonymous daily counts for everyone else. No analytics
// ids, names or phone numbers.

import connectDB from '../../../lib/mongodb';
import AnalyticsEvent from '../../../models/AnalyticsEvent';
import AnalyticsDailyCount from '../../../models/AnalyticsDailyCount';
import { withAdmin } from '../../../lib/adminRoute';
import { resolveRange } from '../../../lib/analytics';

export default withAdmin(['GET'], async (req, res) => {
  const days = resolveRange(req.query.range);
  const start = new Date(Date.now() - days * 86400000);
  const startDay = new Date(start.getTime() + 330 * 60000).toISOString().slice(0, 10);
  await connectDB();

  const [taps, anonymous] = await Promise.all([
    AnalyticsEvent.find({ type: 'whatsapp_click', createdAt: { $gte: start } })
      .sort({ createdAt: -1 })
      .limit(200)
      .select('createdAt path cta productSlug sourceGroup source firstSource country device consented -_id')
      .lean(),
    AnalyticsDailyCount.find({ metric: 'whatsapp_click', day: { $gte: startDay } })
      .sort({ day: -1, count: -1 })
      .limit(200)
      .select('day path cta productSlug country count -_id')
      .lean(),
  ]);

  return res.status(200).json({
    success: true,
    data: {
      taps: taps.map(({ consented, ...tap }) => ({ ...tap, method: consented ? 'consented' : 'old method' })),
      anonymous,
      note: 'Taps from visitors who accepted analytics are listed one by one (latest 200). Everyone else appears only as daily counts.',
    },
  });
});
