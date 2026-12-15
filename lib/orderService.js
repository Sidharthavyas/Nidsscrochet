import mongoose from 'mongoose';
import Order from '../models/Order';
import Product from '../models/Product';
import Coupon from '../models/Coupon';
import { makeCouponRedemptionKey } from './orderAccess';
import { sendOrderConfirmationEmail } from './email';

const TRANSACTION_OPTIONS = {
  readPreference: 'primary',
  readConcern: { level: 'snapshot' },
  writeConcern: { w: 'majority' },
};

export class OrderBusinessError extends Error {
  constructor(code, message, status = 409) {
    super(message);
    this.name = 'OrderBusinessError';
    this.code = code;
    this.status = status;
  }
}

function couponCapacityQuery(code) {
  const now = new Date();
  return {
    code: String(code).toUpperCase(),
    isActive: true,
    $and: [
      { $or: [{ validUntil: null }, { validUntil: { $gt: now } }] },
      { $or: [{ maxUses: null }, { $expr: { $lt: ['$usageCount', '$maxUses'] } }] },
    ],
  };
}

async function decrementInventory(items, session) {
  for (const item of items || []) {
    if (!item.productId) continue;
    const quantity = Math.max(1, Math.floor(Number(item.quantity) || 1));
    const updated = await Product.findOneAndUpdate(
      { _id: item.productId, active: true, stock: { $gte: quantity } },
      { $inc: { stock: -quantity } },
      { returnDocument: 'after', session }
    );
    if (!updated) {
      throw new OrderBusinessError(
        'OUT_OF_STOCK',
        `"${item.name || 'An item'}" is no longer available in the requested quantity.`
      );
    }
  }
}

async function commitCoupon(order, session) {
  if (!order.couponCode) return null;

  const redemptionKey = makeCouponRedemptionKey(
    order.couponCode,
    order.customer?.clerkUserId,
    order.customer?.email
  );

  const prior = await Order.findOne({
    _id: { $ne: order._id },
    couponRedemptionKey: redemptionKey,
  }).session(session);
  if (prior) {
    throw new OrderBusinessError('COUPON_ALREADY_USED', 'This coupon has already been used for this customer.', 400);
  }

  const coupon = await Coupon.findOneAndUpdate(
    couponCapacityQuery(order.couponCode),
    { $inc: { usageCount: 1 } },
    { returnDocument: 'after', session }
  );
  if (!coupon) {
    throw new OrderBusinessError('COUPON_UNAVAILABLE', 'The coupon is no longer available.', 409);
  }

  order.couponId = coupon._id.toString();
  order.couponRedemptionKey = redemptionKey;
  order.couponCommitted = true;
  return coupon;
}

async function releaseInventoryAndCoupon(order, session) {
  if (order.inventoryCommitted && !order.inventoryRestockedAt) {
    for (const item of order.items || []) {
      if (!item.productId) continue;
      const quantity = Math.max(1, Math.floor(Number(item.quantity) || 1));
      await Product.updateOne({ _id: item.productId }, { $inc: { stock: quantity } }, { session });
    }
    order.inventoryCommitted = false;
    order.inventoryRestockedAt = new Date();
  }

  if (order.couponCommitted && order.couponCode && !order.couponReleasedAt) {
    const couponQuery = order.couponId && mongoose.Types.ObjectId.isValid(order.couponId)
      ? { _id: order.couponId, usageCount: { $gt: 0 } }
      : { code: order.couponCode.toUpperCase(), usageCount: { $gt: 0 } };
    await Coupon.updateOne(
      couponQuery,
      { $inc: { usageCount: -1 } },
      { session }
    );
    order.couponCommitted = false;
    order.couponReleasedAt = new Date();
    order.couponRedemptionKey = undefined;
  }
}

// How long after an order is created a payment for it is still accepted.
const LATE_PAYMENT_WINDOW_MS = 48 * 60 * 60 * 1000;

export async function finalizePaidOrder({ orderId, paymentId, signature = null, userId = null, eventKey = null }) {
  let outcome = null;

  try {
    await mongoose.connection.transaction(async (session) => {
      const order = await Order.findOne({ orderId }).session(session);
      if (!order) throw new OrderBusinessError('ORDER_NOT_FOUND', 'Order not found', 404);
      if (order.paymentMethod !== 'online') {
        throw new OrderBusinessError('INVALID_PAYMENT_METHOD', 'This order is not an online-payment order', 400);
      }

      if (['refund_pending', 'refunded'].includes(order.paymentStatus) || order.refundStatus) {
        throw new OrderBusinessError('REFUND_IN_PROGRESS', 'This payment is already in the refund workflow.', 409);
      }

      if (order.paymentVerified && order.inventoryCommitted && order.paymentStatus === 'paid') {
        if (eventKey) order.processedWebhookEvents.addToSet(eventKey);
        if (!order.paymentId && paymentId) order.paymentId = paymentId;
        await order.save({ session });
        outcome = { order, newlyFinalized: false };
        return;
      }

      if (!['pending', 'created', 'cancelled', 'failed'].includes(order.status)) {
        throw new OrderBusinessError('INVALID_ORDER_STATE', `Order cannot be paid from status ${order.status}`, 409);
      }

      // A late payment for an expired order is still accepted for a while (slow
      // UPI/bank confirmations), but not for an order the admin cancelled, and
      // not days later at a price that may no longer apply. The caller refunds.
      const ageMs = Date.now() - new Date(order.createdAt || 0).getTime();
      if (order.fulfillmentStatus === 'CANCELLED' || ageMs > LATE_PAYMENT_WINDOW_MS) {
        throw new OrderBusinessError('ORDER_CLOSED', 'This order is closed and can no longer be paid.', 409);
      }

      await decrementInventory(order.items, session);
      order.inventoryCommitted = true;
      await commitCoupon(order, session);

      order.paymentId = paymentId;
      order.signature = signature || order.signature;
      order.status = 'paid';
      order.paymentStatus = 'paid';
      order.paymentVerified = true;
      order.paidAt = order.paidAt || new Date();
      order.expiresAt = null;
      order.failureReason = null;
      if (userId && !order.customer?.clerkUserId) {
        order.customer.clerkUserId = userId;
        order.isGuest = false;
      }
      if (eventKey) order.processedWebhookEvents.addToSet(eventKey);

      await order.save({ session });
      outcome = { order, newlyFinalized: true };
    }, TRANSACTION_OPTIONS);
  } catch (error) {
    if (error?.code === 11000) {
      throw new OrderBusinessError('COUPON_ALREADY_USED', 'This coupon has already been used for this customer.', 409);
    }
    throw error;
  }

  return outcome;
}

export async function createCodOrderTransaction(orderData) {
  let createdOrder = null;

  try {
    await mongoose.connection.transaction(async (session) => {
      const draft = new Order({
        ...orderData,
        status: 'processing',
        paymentStatus: 'cod_due',
        paymentVerified: false,
        inventoryCommitted: false,
        couponCommitted: false,
      });

      await decrementInventory(draft.items, session);
      draft.inventoryCommitted = true;
      await commitCoupon(draft, session);
      await draft.save({ session });
      createdOrder = draft;
    }, TRANSACTION_OPTIONS);
  } catch (error) {
    if (error?.code === 11000) {
      if (error?.keyPattern?.couponRedemptionKey || error?.keyValue?.couponRedemptionKey) {
        throw new OrderBusinessError('COUPON_ALREADY_USED', 'This coupon has already been used for this customer.', 409);
      }
      if (error?.keyPattern?.checkoutTokenHash || error?.keyValue?.checkoutTokenHash) {
        throw new OrderBusinessError('DUPLICATE_ORDER', 'This checkout request has already been processed.', 409);
      }
      throw new OrderBusinessError('DUPLICATE_ORDER', 'A duplicate checkout request was blocked.', 409);
    }
    throw error;
  }

  return createdOrder;
}

export async function markRefundPending({ orderId, paymentId, refund, reason, markFailed = false }) {
  const update = {
    paymentId: paymentId || undefined,
    paymentVerified: true,
    paymentStatus: 'refund_pending',
    refundId: refund?.id || undefined,
    refundStatus: refund?.status || 'pending',
    failureReason: reason || undefined,
  };
  if (markFailed) update.status = 'failed';

  Object.keys(update).forEach((key) => update[key] === undefined && delete update[key]);
  return Order.findByIdAndUpdate(orderId, { $set: update }, { returnDocument: 'after', runValidators: true });
}

export async function settleProcessedRefund({ refundId, paymentId, amountPaise = null }) {
  let result = null;

  await mongoose.connection.transaction(async (session) => {
    const order = await Order.findOne({
      $or: [
        ...(refundId ? [{ refundId }] : []),
        ...(paymentId ? [{ paymentId }] : []),
      ],
    }).session(session);

    if (!order) return;

    // Only refunds that were put into the app-managed refund workflow may
    // mutate inventory/coupons. A manual Razorpay dashboard refund is recorded
    // externally, but must be reconciled deliberately to avoid restocking a
    // delivered order that has not physically been returned.
    if (!['refund_pending', 'refunded'].includes(order.paymentStatus)) return;

    if (amountPaise !== null && Number(amountPaise) !== Math.round(order.amount * 100)) {
      // Partial/manual refunds must not automatically release the whole order's stock.
      return;
    }

    if (order.paymentStatus === 'refunded' && order.refundStatus === 'processed') {
      result = order;
      return;
    }

    await releaseInventoryAndCoupon(order, session);
    order.refundId = refundId || order.refundId;
    order.refundStatus = 'processed';
    order.paymentStatus = 'refunded';
    order.refundedAt = order.refundedAt || new Date();
    order.status = 'cancelled';
    await order.save({ session });
    result = order;
  }, TRANSACTION_OPTIONS);

  return result;
}

export async function markRefundFailed({ refundId, paymentId }) {
  if (!refundId && !paymentId) return null;
  const update = { refundStatus: 'failed', paymentStatus: 'refund_pending' };
  if (refundId) update.refundId = refundId;
  return Order.findOneAndUpdate(
    {
      $or: [
        ...(refundId ? [{ refundId }] : []),
        ...(paymentId ? [{ paymentId, paymentStatus: 'refund_pending' }] : []),
      ],
    },
    { $set: update },
    { returnDocument: 'after', runValidators: true }
  );
}

export async function cancelAndRestockOrder(orderId, refund = null) {
  let result = null;

  await mongoose.connection.transaction(async (session) => {
    const order = await Order.findById(orderId).session(session);
    if (!order) throw new OrderBusinessError('ORDER_NOT_FOUND', 'Order not found', 404);

    if (['cancelled', 'refunded'].includes(order.status) && !order.inventoryCommitted && !order.couponCommitted) {
      result = order;
      return;
    }

    if (!['paid', 'processing'].includes(order.status)) {
      throw new OrderBusinessError('INVALID_ORDER_STATE', `Order cannot be cancelled from status ${order.status}`, 409);
    }

    if (refund && refund.status !== 'processed') {
      order.refundId = refund.id || order.refundId;
      order.refundStatus = refund.status || 'pending';
      order.paymentStatus = 'refund_pending';
      await order.save({ session });
      result = order;
      return;
    }

    await releaseInventoryAndCoupon(order, session);
    order.status = 'cancelled';
    if (refund) {
      order.refundId = refund.id || order.refundId;
      order.refundStatus = 'processed';
      order.paymentStatus = 'refunded';
      order.refundedAt = order.refundedAt || new Date();
    }

    await order.save({ session });
    result = order;
  }, TRANSACTION_OPTIONS);

  return result;
}

export async function sendOrderConfirmationOnce(orderId, paymentMethod) {
  const staleClaim = new Date(Date.now() - 5 * 60 * 1000);
  const order = await Order.findOneAndUpdate(
    {
      _id: orderId,
      confirmationEmailSentAt: null,
      $or: [
        { confirmationEmailClaimedAt: null },
        { confirmationEmailClaimedAt: { $lt: staleClaim } },
      ],
    },
    { $set: { confirmationEmailClaimedAt: new Date() } },
    { returnDocument: 'after' }
  );

  if (!order) return { success: true, skipped: true };

  try {
    const emailResult = await sendOrderConfirmationEmail(order, order.customer, paymentMethod);
    if (emailResult?.success) {
      await Order.updateOne(
        { _id: order._id },
        { $set: { confirmationEmailSentAt: new Date() }, $unset: { confirmationEmailClaimedAt: 1 } }
      );
    } else {
      await Order.updateOne({ _id: order._id }, { $unset: { confirmationEmailClaimedAt: 1 } });
    }
    return emailResult;
  } catch (error) {
    await Order.updateOne({ _id: order._id }, { $unset: { confirmationEmailClaimedAt: 1 } }).catch(() => {});
    throw error;
  }
}
