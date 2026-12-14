import crypto from 'crypto';
import { getAuth } from '@clerk/nextjs/server';
import connectDB from '../../../lib/mongodb';
import Order from '../../../models/Order';
import { enforceRateLimit } from '../../../lib/rateLimit';
import { hasValidOrderAccess } from '../../../lib/orderAccess';
import { ensureCapturedPayment, createIdempotentRefund } from '../../../lib/razorpay';
import {
  finalizePaidOrder,
  markRefundFailed,
  markRefundPending,
  OrderBusinessError,
  sendOrderConfirmationOnce,
  settleProcessedRefund,
} from '../../../lib/orderService';

function safeSignatureEqual(expected, received) {
  if (typeof received !== 'string' || !/^[a-f0-9]{64}$/i.test(received)) return false;
  const left = Buffer.from(expected, 'hex');
  const right = Buffer.from(received, 'hex');
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function refundKey(orderId) {
  return `refund_${crypto.createHash('sha256').update(String(orderId)).digest('hex').slice(0, 40)}`;
}

async function refundCapturedPayment(order, paymentId, reason) {
  await markRefundPending({
    orderId: order._id,
    paymentId,
    reason,
    markFailed: true,
  });

  try {
    const refund = await createIdempotentRefund({
      paymentId,
      amountPaise: Math.round(order.amount * 100),
      idempotencyKey: refundKey(order.orderId),
      reason,
    });

    await markRefundPending({
      orderId: order._id,
      paymentId,
      refund,
      reason,
      markFailed: true,
    });

    if (refund.status === 'processed') {
      await settleProcessedRefund({
        refundId: refund.id,
        paymentId,
        amountPaise: refund.amount ?? Math.round(order.amount * 100),
      });
    }
    return refund;
  } catch (error) {
    await markRefundFailed({ paymentId }).catch(() => {});
    throw error;
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  res.setHeader('Cache-Control', 'no-store');

  const allowed = await enforceRateLimit(req, res, {
    keyPrefix: 'razorpay_verify',
    points: 12,
    duration: 5 * 60,
    message: 'Too many payment verification attempts. Please try again shortly.',
  });
  if (!allowed) return;

  const { userId } = getAuth(req);

  try {
    if (!process.env.RAZORPAY_KEY_SECRET) {
      return res.status(503).json({ error: 'Payment verification is not configured' });
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
    if (![razorpay_order_id, razorpay_payment_id, razorpay_signature].every((v) => typeof v === 'string' && v.trim())) {
      return res.status(400).json({ error: 'Missing payment details' });
    }
    if (razorpay_order_id.length > 100 || razorpay_payment_id.length > 100 || razorpay_signature.length > 128) {
      return res.status(400).json({ error: 'Invalid payment details' });
    }

    await connectDB();
    const order = await Order.findOne({ orderId: razorpay_order_id }).select('+accessTokenHash');
    if (!order) return res.status(404).json({ error: 'Order not found' });

    const ownedByUser = Boolean(userId && order.customer?.clerkUserId === userId);
    const guestAccess = hasValidOrderAccess(req, order);
    if (!ownedByUser && !guestAccess) return res.status(403).json({ error: 'Order access denied' });

    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    if (!safeSignatureEqual(expectedSignature, razorpay_signature)) {
      console.warn(`[verify-payment] Rejected invalid signature for order ${razorpay_order_id}`);
      return res.status(400).json({ error: 'Invalid payment signature' });
    }

    const expectedAmountPaise = Math.round(order.amount * 100);
    await ensureCapturedPayment(razorpay_payment_id, razorpay_order_id, expectedAmountPaise);

    let outcome;
    try {
      outcome = await finalizePaidOrder({
        orderId: razorpay_order_id,
        paymentId: razorpay_payment_id,
        signature: razorpay_signature,
        userId: userId || null,
        eventKey: `callback:${razorpay_payment_id}`,
      });
    } catch (error) {
      if (error instanceof OrderBusinessError && ['OUT_OF_STOCK', 'COUPON_UNAVAILABLE', 'COUPON_ALREADY_USED', 'ORDER_CLOSED'].includes(error.code)) {
        try {
          const refund = await refundCapturedPayment(order, razorpay_payment_id, error.code.toLowerCase());
          return res.status(409).json({
            error: refund.status === 'processed'
              ? `${error.message} Your captured payment has been fully refunded.`
              : `${error.message} A full refund has been initiated.`,
            refunded: refund.status === 'processed',
            refundPending: refund.status !== 'processed',
          });
        } catch (refundError) {
          console.error('[verify-payment] CRITICAL: refund request failed:', refundError?.message || refundError);
          return res.status(503).json({
            error: 'Payment was captured, but the order could not be fulfilled. Refund reconciliation is required; please contact support with your Order ID.',
            refundPending: true,
          });
        }
      }
      if (error instanceof OrderBusinessError && error.code === 'REFUND_IN_PROGRESS') {
        return res.status(409).json({ error: 'This payment is already being refunded.', refundPending: true });
      }
      throw error;
    }

    try {
      await sendOrderConfirmationOnce(outcome.order._id, 'online');
    } catch (err) {
      console.error('[verify-payment] Confirmation email failed:', err?.message || err);
    }

    return res.status(200).json({
      success: true,
      orderId: outcome.order.orderId,
      paymentId: outcome.order.paymentId || razorpay_payment_id,
      amount: outcome.order.amount,
      alreadyProcessed: !outcome.newlyFinalized,
    });
  } catch (error) {
    console.error('[verify-payment] Error:', error?.message || error);
    if (error instanceof OrderBusinessError) return res.status(error.status || 409).json({ error: error.message });
    if (error?.code === 'PAYMENT_NOT_CAPTURED') {
      return res.status(409).json({ error: 'Payment is still being confirmed. Please check your order again shortly.' });
    }
    if (['PAYMENT_ORDER_MISMATCH', 'PAYMENT_AMOUNT_MISMATCH'].includes(error?.code)) {
      return res.status(400).json({ error: 'Payment details do not match this order' });
    }
    return res.status(500).json({ error: 'Payment verification failed' });
  }
}

// Small JSON bodies only: caps memory and CPU spent on oversized requests.
export const config = { api: { bodyParser: { sizeLimit: '64kb' } } };
