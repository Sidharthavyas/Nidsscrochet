// pages/api/admin/orders/test-flag.js
// Admin-only: mark or unmark a website order as a test order. Test orders stay
// in the ledger but are excluded from revenue, order counts and conversion.
// Never inferred from the amount — only this explicit action sets it.

import connectDB from '../../../../lib/mongodb';
import Order from '../../../../models/Order';
import AnalyticsEvent from '../../../../models/AnalyticsEvent';
import { audit } from '../../../../models/AuditLog';
import { withAdmin } from '../../../../lib/adminRoute';

export default withAdmin(['POST'], async (req, res, { actor }) => {
  const orderId = String(req.body?.orderId || '').trim().slice(0, 100);
  const isTest = req.body?.isTest === true;
  if (!orderId) return res.status(400).json({ success: false, message: 'orderId is required' });

  await connectDB();
  const order = await Order.findOneAndUpdate(
    { orderId },
    { $set: { isTest, testMarkedAt: new Date(), testMarkedBy: actor } },
    { returnDocument: 'after', projection: { orderId: 1, isTest: 1, testMarkedAt: 1, testMarkedBy: 1 } }
  ).lean();
  if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

  // A test order's purchase event must not count as attributed revenue.
  if (isTest) await AnalyticsEvent.deleteOne({ dedupeKey: `order:${orderId}` });

  await audit(actor, isTest ? 'order.mark_test' : 'order.unmark_test', 'order', orderId, ['isTest']);
  return res.status(200).json({ success: true, data: order });
});
