import crypto from 'crypto';
import { isValidPincode } from '../../../lib/address';
import mongoose from 'mongoose';
import { getAuth } from '@clerk/nextjs/server';
import connectDB from '../../../lib/mongodb';
import Order from '../../../models/Order';
import Product from '../../../models/Product';
import Coupon from '../../../models/Coupon';
import { priceOrder } from '../../../lib/pricing';
import { sanitizeHTML, isValidEmail } from '../../../lib/security';
import { enforceRateLimit } from '../../../lib/rateLimit';
import { resolveCheckoutAccess } from '../../../lib/orderAccess';
import { getRazorpayClient } from '../../../lib/razorpay';

const MAX_LINE_ITEMS = 30;
const MAX_QTY_PER_ITEM = 20;

function money(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function productUnitPrice(product) {
  const regular = Number.parseFloat(String(product?.price ?? '').replace(/[^0-9.]/g, ''));
  const sale = Number.parseFloat(String(product?.salePrice ?? '').replace(/[^0-9.]/g, ''));
  const raw = Number.isFinite(sale) && sale > 0 && Number.isFinite(regular) && regular > 0 && sale < regular
    ? sale
    : regular;
  return money(raw);
}

function normalizeCustomer(customer, userId) {
  return {
    clerkUserId: userId || null,
    name: sanitizeHTML(String(customer.name || '').trim()).slice(0, 200),
    email: String(customer.email || '').trim().toLowerCase().slice(0, 320),
    phone: sanitizeHTML(String(customer.phone || '').trim()).slice(0, 30),
    address: sanitizeHTML(String(customer.address || '').trim()).slice(0, 1000),
    addressLine1: sanitizeHTML(String(customer.addressLine1 || '').trim()).slice(0, 500),
    city: sanitizeHTML(String(customer.city || '').trim()).slice(0, 100),
    state: sanitizeHTML(String(customer.state || '').trim()).slice(0, 100),
    pincode: sanitizeHTML(String(customer.pincode || '').trim()).slice(0, 10),
    notes: sanitizeHTML(String(customer.notes || '').trim()).slice(0, 500),
  };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  res.setHeader('Cache-Control', 'no-store');

  const allowed = await enforceRateLimit(req, res, {
    keyPrefix: 'razorpay_create_order',
    points: 8,
    duration: 60,
    blockDuration: 60,
    message: 'Too many checkout attempts. Please wait a moment and try again.',
  });
  if (!allowed) return;

  const { userId } = getAuth(req);
  const isGuest = !userId;

  try {
    await connectDB();
    const { items, customer, couponCode } = req.body || {};
    if (req.body?.ageConfirmed !== true) {
      return res.status(400).json({ error: 'Please confirm you are 18 or older to place an order.' });
    }
    const access = resolveCheckoutAccess(req);

    if (access.checkoutHash) {
      const existing = await Order.findOne({ checkoutTokenHash: access.checkoutHash }).select('+checkoutTokenHash');
      if (existing) {
        if (existing.paymentMethod !== 'online') {
          return res.status(409).json({ error: 'This checkout token was already used for another payment method' });
        }
        return res.status(200).json({
          orderId: existing.orderId,
          amount: Math.round(existing.amount * 100),
          currency: existing.currency,
          dbOrderId: existing._id.toString(),
          orderAccessToken: access.token,
          idempotentReplay: true,
        });
      }
    }

    if (!Array.isArray(items) || items.length === 0 || items.length > MAX_LINE_ITEMS) {
      return res.status(400).json({ error: `Order must contain between 1 and ${MAX_LINE_ITEMS} items` });
    }
    if (!customer || typeof customer !== 'object') {
      return res.status(400).json({ error: 'Customer details are required' });
    }

    const sanitizedCustomer = normalizeCustomer(customer, userId);
    if (!sanitizedCustomer.name) return res.status(400).json({ error: 'Customer name is required' });
    if (!isValidEmail(sanitizedCustomer.email)) return res.status(400).json({ error: 'A valid email address is required' });
    if (sanitizedCustomer.phone.replace(/\D/g, '').length < 10) return res.status(400).json({ error: 'A valid phone number is required' });
    if (!sanitizedCustomer.address) return res.status(400).json({ error: 'Delivery address is required' });
    // Optional here so a checkout page opened before the field existed still works.
    if (sanitizedCustomer.pincode && !isValidPincode(sanitizedCustomer.pincode)) return res.status(400).json({ error: 'Please enter a valid 6-digit PIN code' });

    const requested = new Map();
    for (const item of items) {
      const id = String(item?.productId || item?.id || '');
      if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ error: 'One or more invalid product IDs' });
      const quantity = Number(item?.quantity);
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QTY_PER_ITEM) {
        return res.status(400).json({ error: `Quantity must be between 1 and ${MAX_QTY_PER_ITEM}` });
      }
      requested.set(id, (requested.get(id) || 0) + quantity);
      if (requested.get(id) > MAX_QTY_PER_ITEM) {
        return res.status(400).json({ error: `Maximum quantity per product is ${MAX_QTY_PER_ITEM}` });
      }
    }

    const productIds = [...requested.keys()];
    const dbProducts = await Product.find({ _id: { $in: productIds }, active: true }).lean();
    if (dbProducts.length !== productIds.length) return res.status(400).json({ error: 'One or more products are unavailable' });

    const productMap = new Map(dbProducts.map((p) => [p._id.toString(), p]));
    let subtotal = 0;
    const resolvedItems = [];

    for (const [id, quantity] of requested.entries()) {
      const product = productMap.get(id);
      if (!product || quantity > Number(product.stock || 0)) {
        return res.status(409).json({ error: `Insufficient stock for "${product?.name || 'an item'}".` });
      }
      const unitPrice = productUnitPrice(product);
      if (!Number.isFinite(unitPrice) || unitPrice <= 0) return res.status(409).json({ error: `Invalid price for "${product.name}"` });

      subtotal = money(subtotal + unitPrice * quantity);
      resolvedItems.push({
        productId: id,
        name: product.name,
        price: unitPrice,
        quantity,
        image: product.image || product.images?.[0] || '',
        shipping_charges: product.shipping_charges ?? null,
      });
    }

    let pricingCoupon = null;
    let appliedCouponCode = null;
    if (couponCode) {
      const normalizedCode = String(couponCode).trim().toUpperCase().slice(0, 64);
      const priorUseQuery = userId
        ? { 'customer.clerkUserId': userId, couponCode: normalizedCode, couponCommitted: true }
        : { 'customer.email': sanitizedCustomer.email, couponCode: normalizedCode, isGuest: true, couponCommitted: true };
      if (await Order.exists(priorUseQuery)) return res.status(400).json({ error: 'You have already used this coupon code' });

      const coupon = await Coupon.findOne({ code: normalizedCode, isActive: true }).lean();
      if (!coupon || (coupon.validUntil && coupon.validUntil < new Date()) || (coupon.maxUses !== null && coupon.usageCount >= coupon.maxUses)) {
        return res.status(400).json({ error: 'Invalid or expired coupon code' });
      }
      if (subtotal < Number(coupon.minOrderValue || 0)) {
        return res.status(400).json({ error: `Minimum order value ₹${coupon.minOrderValue} required` });
      }
      pricingCoupon = coupon;
      appliedCouponCode = normalizedCode;
    }

    // lib/pricing.js: the same calculation the bag and checkout pages show.
    // Delivery is based on the pre-coupon value and a fixed coupon can cover it.
    const {
      shipping: serverShipping,
      discount: serverDiscount,
      total: serverAmount,
    } = priceOrder(resolvedItems, pricingCoupon);
    if (serverAmount <= 0) return res.status(400).json({ error: 'Computed order amount must be greater than 0' });

    const razorpay = getRazorpayClient();
    const receiptId = `rcpt_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const amountInPaise = Math.round(serverAmount * 100);
    const razorpayOrder = await razorpay.orders.create({
      amount: amountInPaise,
      currency: 'INR',
      receipt: receiptId.slice(0, 40),
      notes: {
        clerkUserId: userId || 'guest',
        customerEmail: sanitizedCustomer.email,
        isGuest: String(isGuest),
        itemCount: String(resolvedItems.length),
      },
    });

    const order = await Order.create({
      orderId: razorpayOrder.id,
      amount: serverAmount,
      currency: 'INR',
      status: 'pending',
      paymentStatus: 'pending',
      paymentMethod: 'online',
      paymentVerified: false,
      ageConfirmed: true,
      isGuest,
      expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      shippingCharges: serverShipping,
      couponCode: appliedCouponCode,
      discountAmount: serverDiscount,
      items: resolvedItems,
      customer: sanitizedCustomer,
      accessTokenHash: access.hash,
      ...(access.checkoutHash ? { checkoutTokenHash: access.checkoutHash } : {}),
    });

    return res.status(200).json({
      orderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
      dbOrderId: order._id.toString(),
      orderAccessToken: access.token,
    });
  } catch (error) {
    console.error('[create-order] Error:', error?.message || error);
    if (error?.code === 11000) {
      const access = resolveCheckoutAccess(req);
      if (access.checkoutHash) {
        const existing = await Order.findOne({ checkoutTokenHash: access.checkoutHash }).select('+checkoutTokenHash');
        if (existing?.paymentMethod === 'online') {
          return res.status(200).json({
            orderId: existing.orderId,
            amount: Math.round(existing.amount * 100),
            currency: existing.currency,
            dbOrderId: existing._id.toString(),
            orderAccessToken: access.token,
            idempotentReplay: true,
          });
        }
      }
    }
    return res.status(500).json({ error: 'Failed to create order' });
  }
}

// Small JSON bodies only: caps memory and CPU spent on oversized requests.
export const config = { api: { bodyParser: { sizeLimit: '64kb' } } };
