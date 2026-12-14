import { getAuth } from '@clerk/nextjs/server';
import connectDB from '../../../lib/mongodb';
import Order from '../../../models/Order';
import { enforceRateLimit } from '../../../lib/rateLimit';
import { hasValidOrderAccess } from '../../../lib/orderAccess';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  res.setHeader('Cache-Control', 'no-store');

  const allowed = await enforceRateLimit(req, res, {
    keyPrefix: 'order_cancel',
    points: 12,
    duration: 5 * 60,
  });
  if (!allowed) return;

  const { userId } = getAuth(req);

  try {
    await connectDB();
    const { razorpayOrderId } = req.body || {};
    if (typeof razorpayOrderId !== 'string' || !razorpayOrderId.trim()) {
      return res.status(400).json({ error: 'razorpayOrderId is required' });
    }

    const order = await Order.findOne({ orderId: razorpayOrderId.trim() }).select('+accessTokenHash');
    if (!order) return res.status(200).json({ success: true, message: 'No pending order to cancel' });

    const ownedByUser = Boolean(userId && order.customer?.clerkUserId === userId);
    if (!ownedByUser && !hasValidOrderAccess(req, order)) {
      return res.status(403).json({ error: 'Order access denied' });
    }

    if (order.paymentMethod !== 'online' || !['pending', 'created'].includes(order.status) || order.paymentVerified) {
      return res.status(200).json({ success: true, message: 'No pending order to cancel' });
    }

    await Order.updateOne(
      { _id: order._id, paymentVerified: false, status: { $in: ['pending', 'created'] } },
      { $set: { status: 'cancelled', failureReason: 'checkout_dismissed' } }
    );

    return res.status(200).json({ success: true, message: 'Order cancelled' });
  } catch (error) {
    console.error('[cancel] Error:', error?.message || error);
    return res.status(500).json({ error: 'Failed to cancel order' });
  }
}

// Small JSON bodies only: caps memory and CPU spent on oversized requests.
export const config = { api: { bodyParser: { sizeLimit: '64kb' } } };
