import connectDB from '../../../lib/mongodb';
import Order from '../../../models/Order';
import { enforceRateLimit } from '../../../lib/rateLimit';
import { isValidEmail } from '../../../lib/security';

function trackingView(order) {
  return {
    orderId: order.orderId,
    status: order.status,
    paymentStatus: order.paymentStatus,
    paymentMethod: order.paymentMethod,
    createdAt: order.createdAt,
    amount: order.amount,
    currency: order.currency,
    shippingCharges: order.shippingCharges,
    discountAmount: order.discountAmount,
    items: order.items,
  };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ success: false, message: 'Method not allowed' });
  res.setHeader('Cache-Control', 'no-store');

  const allowed = await enforceRateLimit(req, res, {
    keyPrefix: 'order_track',
    points: 10,
    duration: 10 * 60,
    blockDuration: 10 * 60,
    message: 'Too many tracking attempts. Please try again later.',
  });
  if (!allowed) return;

  try {
    const orderId = String(req.body?.orderId || '').trim().slice(0, 100);
    const email = String(req.body?.email || '').trim().toLowerCase().slice(0, 320);
    if (!orderId || !email) return res.status(400).json({ success: false, message: 'Order ID and email are required' });
    if (!isValidEmail(email)) return res.status(400).json({ success: false, message: 'Invalid email address' });

    await connectDB();
    const order = await Order.findOne({
      orderId,
      'customer.email': email,
      status: { $nin: ['pending', 'created'] },
    }).lean();

    if (!order) {
      return res.status(404).json({ success: false, message: 'No order found matching that ID and email' });
    }

    return res.status(200).json({ success: true, data: trackingView(order) });
  } catch (error) {
    console.error('[track-order] Error:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Failed to track order' });
  }
}
