import { getAuth } from '@clerk/nextjs/server';
import connectDB from '../../../lib/mongodb';
import Order from '../../../models/Order';
import { enforceRateLimit } from '../../../lib/rateLimit';
import { hasValidOrderAccess } from '../../../lib/orderAccess';

function publicOrderView(order) {
  return {
    orderId: order.orderId,
    amount: order.amount,
    currency: order.currency,
    status: order.status,
    paymentStatus: order.paymentStatus,
    paymentMethod: order.paymentMethod,
    shippingCharges: order.shippingCharges,
    discountAmount: order.discountAmount,
    couponCode: order.couponCode || null,
    items: order.items,
    createdAt: order.createdAt,
    paidAt: order.paidAt || null,
    isGuest: Boolean(order.isGuest),
  };
}

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  res.setHeader('Cache-Control', 'no-store');

  const allowed = await enforceRateLimit(req, res, {
    keyPrefix: 'order_get',
    points: 30,
    duration: 5 * 60,
  });
  if (!allowed) return;

  const { userId } = getAuth(req);

  try {
    await connectDB();
    const orderId = typeof req.query.orderId === 'string' ? req.query.orderId.trim() : '';
    if (!orderId || orderId.length > 100) return res.status(400).json({ error: 'Order ID required' });

    const order = await Order.findOne({ orderId }).select('+accessTokenHash');
    if (!order) return res.status(404).json({ error: 'Order not found' });

    const ownedByUser = Boolean(userId && order.customer?.clerkUserId === userId);
    if (!ownedByUser && !hasValidOrderAccess(req, order)) {
      return res.status(403).json({ error: 'Order access denied' });
    }

    return res.status(200).json({ order: publicOrderView(order) });
  } catch (error) {
    console.error('[get-order] Error:', error?.message || error);
    return res.status(500).json({ error: 'Failed to fetch order' });
  }
}
