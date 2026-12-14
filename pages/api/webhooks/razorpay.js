// pages/api/webhooks/razorpay.js
// ---------------------------------------------------------------------------
// Razorpay webhook: records payments even if the shopper's browser never
// reaches verify-payment (closed tab, lost network, app switch).
//
// Server-to-server only — authenticated by Razorpay's HMAC signature, never by
// Clerk or cookies.
//
// Security notes:
//   - Signature compared in constant time over the exact raw body.
//   - Body size is capped before hashing.
//   - The event payload is NOT trusted for money: the payment is re-fetched
//     from the Razorpay API and its order id + amount are checked against our
//     own order record (ensureCapturedPayment).
//   - Payment is finalised through the same transactional path as
//     verify-payment (finalizePaidOrder), so stock, coupons and the
//     "already paid" state stay consistent whichever one arrives first.
//   - Internal failures return 500 so Razorpay retries; nothing internal is
//     echoed back in the response.
// ---------------------------------------------------------------------------

import crypto from 'crypto';
import connectDB from '../../../lib/mongodb';
import Order from '../../../models/Order';
import { ensureCapturedPayment, createIdempotentRefund } from '../../../lib/razorpay';
import {
  finalizePaidOrder,
  markRefundFailed,
  markRefundPending,
  OrderBusinessError,
  sendOrderConfirmationOnce,
  settleProcessedRefund,
} from '../../../lib/orderService';

export const config = {
  api: {
    bodyParser: false, // raw body is required for signature verification
  },
};

const MAX_BODY_BYTES = 256 * 1024;

class BodyTooLargeError extends Error {}

function getRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new BodyTooLargeError('Webhook body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function signatureIsValid(rawBody, received, secret) {
  if (typeof received !== 'string' || !/^[a-f0-9]{64}$/i.test(received)) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest();
  const actual = Buffer.from(received, 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

// Same idempotency key as verify-payment, so if both race to refund the same
// payment Razorpay only creates one refund.
function refundKey(orderId) {
  return `refund_${crypto.createHash('sha256').update(String(orderId)).digest('hex').slice(0, 40)}`;
}

async function refundUnfulfillablePayment(order, paymentId, reason) {
  await markRefundPending({ orderId: order._id, paymentId, reason, markFailed: true });
  try {
    const refund = await createIdempotentRefund({
      paymentId,
      amountPaise: Math.round(order.amount * 100),
      idempotencyKey: refundKey(order.orderId),
      reason,
    });
    await markRefundPending({ orderId: order._id, paymentId, refund, reason, markFailed: true });
    if (refund.status === 'processed') {
      await settleProcessedRefund({
        refundId: refund.id,
        paymentId,
        amountPaise: refund.amount ?? Math.round(order.amount * 100),
      });
    }
  } catch (error) {
    await markRefundFailed({ paymentId }).catch(() => {});
    throw error;
  }
}

async function handlePaymentSuccess(payment) {
  const orderId = typeof payment?.order_id === 'string' ? payment.order_id : '';
  const paymentId = typeof payment?.id === 'string' ? payment.id : '';
  if (!orderId || !paymentId || orderId.length > 100 || paymentId.length > 100) return 'ignored_no_order';

  const order = await Order.findOne({ orderId }).lean();
  if (!order) return 'ignored_unknown_order'; // e.g. a payment link not created by this site
  if (order.paymentMethod !== 'online') return 'ignored_not_online';

  // Authoritative check against the Razorpay API (also captures an
  // "authorized" payment, exactly like verify-payment does).
  try {
    await ensureCapturedPayment(paymentId, orderId, Math.round(order.amount * 100));
  } catch (error) {
    if (error?.code === 'PAYMENT_NOT_CAPTURED') return 'waiting_for_capture';
    if (['PAYMENT_ORDER_MISMATCH', 'PAYMENT_AMOUNT_MISMATCH'].includes(error?.code)) {
      console.error(`[webhook] SECURITY: payment ${paymentId} does not match order ${orderId} (${error.code})`);
      return 'rejected_mismatch';
    }
    throw error;
  }

  let outcome;
  try {
    outcome = await finalizePaidOrder({ orderId, paymentId, eventKey: `webhook:${paymentId}` });
  } catch (error) {
    if (error instanceof OrderBusinessError) {
      if (['OUT_OF_STOCK', 'COUPON_UNAVAILABLE', 'COUPON_ALREADY_USED', 'ORDER_CLOSED'].includes(error.code)) {
        await refundUnfulfillablePayment(order, paymentId, error.code.toLowerCase());
        console.error(`[webhook] Order ${orderId} could not be fulfilled (${error.code}); full refund initiated`);
        return 'refunded';
      }
      if (['REFUND_IN_PROGRESS', 'INVALID_ORDER_STATE', 'ORDER_NOT_FOUND', 'INVALID_PAYMENT_METHOD'].includes(error.code)) {
        console.error(`[webhook] Order ${orderId} not finalised: ${error.code}`);
        return 'ignored_state';
      }
    }
    throw error;
  }

  if (outcome?.newlyFinalized) {
    try {
      await sendOrderConfirmationOnce(outcome.order._id, 'online');
    } catch (error) {
      console.error('[webhook] Confirmation email failed:', error?.message || error);
    }
  }
  return outcome?.newlyFinalized ? 'paid' : 'already_paid';
}

async function handlePaymentFailed(payment) {
  const orderId = typeof payment?.order_id === 'string' ? payment.order_id : '';
  if (!orderId) return 'ignored_no_order';
  // Only a still-unpaid attempt can be marked failed; a later successful retry
  // on the same Razorpay order is still accepted by finalizePaidOrder.
  await Order.updateOne(
    { orderId, paymentVerified: false, status: { $in: ['pending', 'created'] } },
    { $set: { status: 'failed', failureReason: 'payment_failed' } }
  );
  return 'failed_recorded';
}

async function handleRefundProcessed(refund) {
  if (typeof refund?.id !== 'string' || typeof refund?.payment_id !== 'string') return 'ignored';
  await settleProcessedRefund({
    refundId: refund.id,
    paymentId: refund.payment_id,
    amountPaise: Number.isFinite(Number(refund.amount)) ? Number(refund.amount) : null,
  });
  return 'refund_settled';
}

async function handleRefundFailed(refund) {
  if (typeof refund?.id !== 'string' && typeof refund?.payment_id !== 'string') return 'ignored';
  await markRefundFailed({ refundId: refund.id, paymentId: refund.payment_id });
  console.error(`[webhook] Refund ${refund.id} FAILED for payment ${refund.payment_id} — needs manual action`);
  return 'refund_failed_recorded';
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) {
    console.error('[webhook] RAZORPAY_WEBHOOK_SECRET not configured');
    return res.status(503).json({ error: 'Webhook not configured' });
  }

  let rawBody;
  try {
    rawBody = await getRawBody(req);
  } catch (error) {
    if (error instanceof BodyTooLargeError) return res.status(413).json({ error: 'Payload too large' });
    return res.status(400).json({ error: 'Unreadable body' });
  }

  if (!signatureIsValid(rawBody, req.headers['x-razorpay-signature'], secret)) {
    console.error('[webhook] Rejected request with invalid signature');
    return res.status(400).json({ error: 'Invalid signature' });
  }

  let event;
  try {
    event = JSON.parse(rawBody.toString('utf8'));
  } catch {
    return res.status(400).json({ error: 'Invalid JSON' });
  }

  try {
    await connectDB();
    const type = String(event?.event || '');
    let result;

    switch (type) {
      case 'payment.captured':
      case 'payment.authorized':
      case 'order.paid':
        result = await handlePaymentSuccess(event?.payload?.payment?.entity);
        break;
      case 'payment.failed':
        result = await handlePaymentFailed(event?.payload?.payment?.entity);
        break;
      case 'refund.processed':
        result = await handleRefundProcessed(event?.payload?.refund?.entity);
        break;
      case 'refund.failed':
        result = await handleRefundFailed(event?.payload?.refund?.entity);
        break;
      default:
        result = 'unhandled_event';
    }

    return res.status(200).json({ status: result });
  } catch (error) {
    // Transient failure (DB, Razorpay API). 500 makes Razorpay retry later.
    console.error('[webhook] Processing error:', error?.message || error);
    return res.status(500).json({ error: 'Webhook processing failed' });
  }
}
