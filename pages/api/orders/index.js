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
import {
  canEditPaymentStatus,
  canTransition,
  FULFILLMENT_STATUSES,
  LEGACY_IMPLIED_FULFILLMENT,
  LEGACY_TERMINAL_STATUSES,
  legacyStatusFor,
  MANUAL_PAYMENT_STATUSES,
  normalizeFulfillmentInput,
  resolveFulfillmentStatus,
} from '../../../lib/orderStatus';

// Legacy status vocabulary, kept for the GET filter so the existing admin
// filter chips and any bookmarked ?status= links keep working unchanged.
const LEGACY_STATUSES = [
  'pending',
  'created',
  'paid',
  'failed',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
  'refunded',
];

function refundKey(orderId, failedRefundId = '') {
  const material = failedRefundId ? `${orderId}|retry-after:${failedRefundId}` : String(orderId);
  return `cancel_${crypto.createHash('sha256').update(material).digest('hex').slice(0, 40)}`;
}

/**
 * Filters accept both the legacy lowercase values and the standardized ones.
 *
 * This mirrors resolveFulfillmentStatus() rather than guessing a single legacy
 * value: the old version called legacyStatusFor(upper, {}) with an empty order,
 * so CONFIRMED resolved to 'paid' only, and every cash-on-delivery order (which
 * lives at legacy 'processing') was missing from the Confirmed filter.
 */
function buildStatusQuery(status) {
  if (status === 'guest') return { isGuest: true };
  if (LEGACY_STATUSES.includes(status)) return { status };

  const upper = String(status).toUpperCase();
  if (!FULFILLMENT_STATUSES.includes(upper)) return null;

  const terminal = LEGACY_TERMINAL_STATUSES;

  // Terminal legacy states and an explicit fulfilment cancel both mean cancelled.
  if (upper === 'CANCELLED') {
    return { $or: [{ status: { $in: terminal } }, { fulfillmentStatus: 'CANCELLED' }] };
  }

  // Legacy 'pending'/'created' always wins over any stored stage.
  if (upper === 'PENDING') {
    return { status: { $in: ['pending', 'created'] }, fulfillmentStatus: { $ne: 'CANCELLED' } };
  }

  const notFinished = { $nin: [...terminal, 'delivered', 'pending', 'created'] };
  const clauses = [{
    fulfillmentStatus: upper,
    status: upper === 'DELIVERED' ? { $nin: terminal } : notFinished,
  }];

  const implied = LEGACY_IMPLIED_FULFILLMENT[upper] || [];
  if (implied.length) {
    clauses.push({ fulfillmentStatus: { $exists: false }, status: { $in: implied } });
  }

  return { $or: clauses };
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

      let query = {};
      if (status !== 'all') {
        const statusQuery = buildStatusQuery(status);
        if (!statusQuery) return res.status(400).json({ success: false, message: 'Invalid status filter' });
        query = statusQuery;
      }

      const [orders, total] = await Promise.all([
        Order.find(query).select('-signature -processedWebhookEvents -couponRedemptionKey').sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        Order.countDocuments(query),
      ]);

      return res.status(200).json({ success: true, data: orders, total, page, totalPages: Math.ceil(total / limit) });
    }

    if (req.method === 'PUT') {
      const { orderId, status, paymentStatus } = req.body || {};
      if (!orderId) return res.status(400).json({ success: false, message: 'orderId is required' });
      if (!status && !paymentStatus) {
        return res.status(400).json({ success: false, message: 'status or paymentStatus is required' });
      }

      const currentOrder = await Order.findById(orderId);
      if (!currentOrder) return res.status(404).json({ success: false, message: 'Order not found' });

      /* ---------------- Payment status (cash-on-delivery only) --------------- */
      // Online payments stay owned by Razorpay verification and the webhook —
      // this branch never touches them.
      if (paymentStatus && !status) {
        if (!MANUAL_PAYMENT_STATUSES.includes(paymentStatus)) {
          return res.status(400).json({ success: false, message: 'Invalid payment status' });
        }
        if (!canEditPaymentStatus(currentOrder)) {
          return res.status(409).json({
            success: false,
            message: 'Payment status can only be set by hand on an active cash-on-delivery order.',
          });
        }

        const paymentUpdate = { paymentStatus };
        if (paymentStatus === 'paid') paymentUpdate.paidAt = currentOrder.paidAt || new Date();

        const updated = await Order.findOneAndUpdate(
          { _id: currentOrder._id, paymentStatus: currentOrder.paymentStatus },
          { $set: paymentUpdate },
          { returnDocument: 'after', runValidators: true }
        ).lean();
        if (!updated) {
          return res.status(409).json({ success: false, message: 'Order changed concurrently. Refresh and try again.' });
        }
        return res.status(200).json({ success: true, data: updated });
      }

      /* ---------------- Fulfilment status ----------------------------------- */
      const nextStatus = normalizeFulfillmentInput(status);
      if (!nextStatus) return res.status(400).json({ success: false, message: 'Invalid status' });

      const currentStatus = resolveFulfillmentStatus(currentOrder);

      if (currentOrder.paymentStatus === 'refund_pending' && nextStatus !== 'CANCELLED') {
        return res.status(409).json({ success: false, message: 'This order has a refund in progress and cannot move to fulfilment.' });
      }

      if (!canTransition(currentStatus, nextStatus)) {
        return res.status(400).json({ success: false, message: `Cannot move an order from '${currentStatus}' to '${nextStatus}'.` });
      }

      if (nextStatus === 'CANCELLED') {
        // Unpaid online attempts did not reserve stock/coupons and can be cancelled directly.
        if (['pending', 'created'].includes(currentOrder.status)) {
          currentOrder.status = 'cancelled';
          currentOrder.fulfillmentStatus = 'CANCELLED';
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
        const cancelledDoc = cancelled.toObject();

        // Stamp CANCELLED unconditionally. When a Razorpay refund is still in
        // flight, cancelAndRestockOrder leaves the legacy `status` at 'paid'
        // until the refund.processed webhook lands — previously that meant the
        // admin saw a success toast while the row stayed on its old status and
        // the customer was still told their piece was being made. The
        // cancellation decision is final at this point; only the money is
        // pending, and that is what the payment badge reports.
        if (cancelledDoc.fulfillmentStatus !== 'CANCELLED') {
          await Order.updateOne({ _id: cancelled._id }, { $set: { fulfillmentStatus: 'CANCELLED' } });
          cancelledDoc.fulfillmentStatus = 'CANCELLED';
        }
        return res.status(200).json({ success: true, data: cancelledDoc });
      }

      const legacyStatus = legacyStatusFor(nextStatus, currentOrder);
      const statusUpdate = { fulfillmentStatus: nextStatus, status: legacyStatus };

      // Cash collected on the doorstep — unchanged behaviour, now also fired
      // when the order reaches DELIVERED through the new pipeline.
      if (currentOrder.paymentMethod === 'cod' && nextStatus === 'DELIVERED') {
        statusUpdate.paymentStatus = 'paid';
        statusUpdate.paidAt = currentOrder.paidAt || new Date();
      }

      // Shipment timestamps stay factual: set only on the first real transition.
      if (nextStatus === 'SHIPPED' && !currentOrder.shipment?.shippedAt) {
        statusUpdate['shipment.shippedAt'] = new Date();
      }
      if (nextStatus === 'DELIVERED') {
        if (!currentOrder.shipment?.deliveredAt) statusUpdate['shipment.deliveredAt'] = new Date();
        if (currentOrder.shipment?.trackingNumber) statusUpdate['shipment.shipmentStatus'] = 'delivered';
      }

      const order = await Order.findOneAndUpdate(
        { _id: currentOrder._id, status: currentOrder.status },
        { $set: statusUpdate },
        { returnDocument: 'after', runValidators: true }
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