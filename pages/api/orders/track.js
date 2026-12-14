import connectDB from '../../../lib/mongodb';
import Order from '../../../models/Order';
import { enforceRateLimit } from '../../../lib/rateLimit';
import { isValidEmail } from '../../../lib/security';

// Only the fields the tracking screen renders. Courier scans are included
// because the customer is entitled to them, but nothing else about the order
// record is exposed.
function shipmentView(shipment) {
  if (!shipment) return null;
  return {
    courier: shipment.courier || null,
    courierName: shipment.courierName || '',
    trackingNumber: shipment.trackingNumber || '',
    trackingUrl: shipment.trackingUrl || '',
    shipmentStatus: shipment.shipmentStatus || 'not_shipped',
    estimatedDeliveryDate: shipment.estimatedDeliveryDate || null,
    shippedAt: shipment.shippedAt || null,
    deliveredAt: shipment.deliveredAt || null,
    lastTrackingSync: shipment.lastTrackingSync || null,
    trackingEvents: Array.isArray(shipment.trackingEvents)
      ? shipment.trackingEvents.slice(0, 12).map((event) => ({
          status: event.status || '',
          description: event.description || '',
          location: event.location || '',
          occurredAt: event.occurredAt || null,
        }))
      : [],
  };
}

function trackingView(order) {
  return {
    orderId: order.orderId,
    status: order.status,
    fulfillmentStatus: order.fulfillmentStatus || null,
    paymentStatus: order.paymentStatus,
    paymentMethod: order.paymentMethod,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    amount: order.amount,
    currency: order.currency,
    shippingCharges: order.shippingCharges,
    discountAmount: order.discountAmount,
    items: order.items,
    shipment: shipmentView(order.shipment),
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

// Small JSON bodies only: caps memory and CPU spent on oversized requests.
export const config = { api: { bodyParser: { sizeLimit: '64kb' } } };
