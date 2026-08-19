import crypto from 'crypto';
import connectDB from '../../../lib/mongodb';
import Order from '../../../models/Order';
import { verifyAdmin } from '../../../lib/authMiddleware';
import { createIdempotentRefund } from '../../../lib/razorpay';
import {
  cancelAndRestockOrder,
  markRefundFailed,
  markRefundPending,
  OrderBusinessError,
} from '../../../lib/orderService';

const VALID_TRANSITIONS = {
  pending: ['cancelled'],
  created: ['cancelled'],
  paid: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
  failed: [],
  refunded: [],
};

function refundKey(orderId, failedRefundId = '') {
  const material = failedRefundId ? `${orderId}|retry-after:${failedRefundId}` : String(orderId);
  return `cancel_${crypto.createHash('sha256').update(material).digest('hex').slice(0, 40)}`;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const auth = verifyAdmin(req);
  if (!auth.valid) return res.status(401).json({ success: false, message: auth.error || 'Unauthorized' });

  try {
    await connectDB();

    if (req.method === 'GET') {
      const page = Math.max(1, Math.min(100000, parseInt(req.query.page, 10) || 1));
      const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 50));
      const skip = (page - 1) * limit;
      const status = typeof req.query.status === 'string' ? req.query.status : 'all';

      const query = {};
      if (status !== 'all') {
        if (status === 'guest') query.isGuest = true;
        else if (Object.prototype.hasOwnProperty.call(VALID_TRANSITIONS, status)) query.status = status;
        else return res.status(400).json({ success: false, message: 'Invalid status filter' });
      }

      const [orders, total] = await Promise.all([
        Order.find(query).select('-signature -processedWebhookEvents -couponRedemptionKey').sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        Order.countDocuments(query),
      ]);

      return res.status(200).json({ success: true, data: orders, total, page, totalPages: Math.ceil(total / limit) });
    }

    if (req.method === 'PUT') {
      const { orderId, status } = req.body || {};
      if (!orderId || !status) return res.status(400).json({ success: false, message: 'orderId and status are required' });
      if (!Object.prototype.hasOwnProperty.call(VALID_TRANSITIONS, status)) {
        return res.status(400).json({ success: false, message: 'Invalid status' });
      }

      const currentOrder = await Order.findById(orderId);
      if (!currentOrder) return res.status(404).json({ success: false, message: 'Order not found' });
      if (currentOrder.paymentStatus === 'refund_pending' && status !== 'cancelled') {
        return res.status(409).json({ success: false, message: 'This order has a refund in progress and cannot move to fulfilment.' });
      }

      const allowed = VALID_TRANSITIONS[currentOrder.status] || [];
      if (!allowed.includes(status)) {
        return res.status(400).json({ success: false, message: `Cannot transition from '${currentOrder.status}' to '${status}'.` });
      }

      if (status === 'cancelled') {
        // Unpaid online attempts did not reserve stock/coupons and can be cancelled directly.
        if (['pending', 'created'].includes(currentOrder.status)) {
          currentOrder.status = 'cancelled';
          currentOrder.failureReason = 'admin_cancelled';
          await currentOrder.save();
          return res.status(200).json({ success: true, data: currentOrder.toObject() });
        }

        let refund = null;
        if (currentOrder.paymentMethod === 'online' && currentOrder.paymentVerified) {
          if (!currentOrder.paymentId) {
            return res.status(409).json({ success: false, message: 'Cannot refund: payment ID is missing. Reconcile this order in Razorpay first.' });
          }

          // Record intent before calling Razorpay. If the HTTP response is lost but
          // Razorpay accepted the refund, refund.processed can safely reconcile it.
          await markRefundPending({
            orderId: currentOrder._id,
            paymentId: currentOrder.paymentId,
            reason: 'admin_cancelled_order',
          });

          try {
            refund = await createIdempotentRefund({
              paymentId: currentOrder.paymentId,
              amountPaise: Math.round(currentOrder.amount * 100),
              idempotencyKey: refundKey(
                currentOrder.orderId,
                currentOrder.refundStatus === 'failed' ? currentOrder.refundId : ''
              ),
              reason: 'admin_cancelled_order',
            });
            await markRefundPending({
              orderId: currentOrder._id,
              paymentId: currentOrder.paymentId,
              refund,
              reason: 'admin_cancelled_order',
            });
          } catch (error) {
            await markRefundFailed({ paymentId: currentOrder.paymentId }).catch(() => {});
            console.error('[orders] Refund request failed or is uncertain:', error?.message || error);
            return res.status(502).json({
              success: false,
              message: 'Refund confirmation was not received. The order is held in refund-pending state; retry safely after checking Razorpay.',
            });
          }
        }

        const cancelled = await cancelAndRestockOrder(currentOrder._id, refund);
        return res.status(200).json({ success: true, data: cancelled.toObject() });
      }

      const statusUpdate = { status };
      if (currentOrder.paymentMethod === 'cod' && status === 'delivered') {
        statusUpdate.paymentStatus = 'paid';
        statusUpdate.paidAt = currentOrder.paidAt || new Date();
      }

      const order = await Order.findOneAndUpdate(
        { _id: currentOrder._id, status: currentOrder.status },
        { $set: statusUpdate },
        { new: true, runValidators: true }
      ).lean();
      if (!order) return res.status(409).json({ success: false, message: 'Order changed concurrently. Refresh and try again.' });

      return res.status(200).json({ success: true, data: order });
    }

    res.setHeader('Allow', ['GET', 'PUT']);
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  } catch (error) {
    console.error('[orders] Error:', error?.message || error);
    if (error instanceof OrderBusinessError) {
      return res.status(error.status || 409).json({ success: false, message: error.message });
    }
    return res.status(500).json({ success: false, message: 'Order operation failed' });
  }
}
