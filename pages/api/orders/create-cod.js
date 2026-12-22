import crypto from 'crypto';
import { isValidPincode } from '../../../lib/address';
import mongoose from 'mongoose';
import { getAuth } from '@clerk/nextjs/server';
import connectDB from '../../../lib/mongodb';
import Order from '../../../models/Order';
import Coupon from '../../../models/Coupon';
import Product from '../../../models/Product';
import { priceOrder } from '../../../lib/pricing';
import { sanitizeHTML, isValidEmail } from '../../../lib/security';
import { enforceRateLimit } from '../../../lib/rateLimit';
import { resolveCheckoutAccess } from '../../../lib/orderAccess';
import { createCodOrderTransaction, OrderBusinessError, sendOrderConfirmationOnce } from '../../../lib/orderService';

// COD orders take stock the moment they are placed, before anyone has paid or
// confirmed the phone number, so they are kept small: a fake COD order can only
// hold a little stock, and each phone number can place a few per day.
const MAX_LINE_ITEMS = 10;
const MAX_QTY_PER_ITEM = 5;
const MAX_TOTAL_UNITS = 15;

const money = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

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
  if (req.method !== 'POST') return res.status(405).json({ success: false, message: 'Method not allowed' });
  res.setHeader('Cache-Control', 'no-store');

  const allowed = await enforceRateLimit(req, res, {
    keyPrefix: 'cod_create_order',
    points: 3,
    duration: 10 * 60,
    blockDuration: 10 * 60,
    message: 'Too many COD checkout attempts. Please try again later.',
  });
  if (!allowed) return;

  const { userId } = getAuth(req);
  const isGuest = !userId;

  try {
    await connectDB();
    const { items, customer, couponCode } = req.body || {};
    if (req.body?.ageConfirmed !== true) {
      return res.status(400).json({ success: false, message: 'Please confirm you are 18 or older to place an order.' });
    }
    const access = resolveCheckoutAccess(req);

    if (access.checkoutHash) {
      const existing = await Order.findOne({ checkoutTokenHash: access.checkoutHash }).select('+checkoutTokenHash');
      if (existing) {
        if (existing.paymentMethod !== 'cod') {
          return res.status(409).json({ success: false, message: 'This checkout token was already used for another payment method' });
        }
        return res.status(200).json({
          success: true,
          orderId: existing.orderId,
          dbOrderId: existing._id.toString(),
          amount: existing.amount,
          orderAccessToken: access.token,
          idempotentReplay: true,
        });
      }
    }

    if (!Array.isArray(items) || items.length === 0 || items.length > MAX_LINE_ITEMS || !customer) {
      return res.status(400).json({ success: false, message: `Order must contain between 1 and ${MAX_LINE_ITEMS} items` });
    }

    const sanitizedCustomer = normalizeCustomer(customer, userId);
    if (!sanitizedCustomer.name) return res.status(400).json({ success: false, message: 'Customer name is required' });
    if (!isValidEmail(sanitizedCustomer.email)) return res.status(400).json({ success: false, message: 'A valid email address is required' });
    if (sanitizedCustomer.phone.replace(/\D/g, '').length < 10) return res.status(400).json({ success: false, message: 'A valid phone number is required' });
    if (!sanitizedCustomer.address) return res.status(400).json({ success: false, message: 'Delivery address is required' });
    // Optional here so a checkout page opened before the field existed still works.
    if (sanitizedCustomer.pincode && !isValidPincode(sanitizedCustomer.pincode)) return res.status(400).json({ success: false, message: 'Please enter a valid 6-digit PIN code' });

    const phoneDigits = sanitizedCustomer.phone.replace(/\D/g, '').slice(-10);
    const phoneAllowed = await enforceRateLimit(req, res, {
      keyPrefix: 'cod_phone',
      points: 3,
      duration: 24 * 60 * 60,
      key: phoneDigits,
      message: 'Too many Cash on Delivery orders for this phone number today. Please message us on WhatsApp.',
    });
    if (!phoneAllowed) return;
    const globalAllowed = await enforceRateLimit(req, res, {
      keyPrefix: 'cod_all',
      points: 30,
      duration: 60 * 60,
      key: 'all',
      message: 'Cash on Delivery is busy right now. Please try again later or message us on WhatsApp.',
    });
    if (!globalAllowed) return;

    const requested = new Map();
    for (const item of items) {
      const id = String(item?.productId || item?.id || '');
      if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ success: false, message: 'One or more invalid product IDs' });
      const quantity = Number(item?.quantity);
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QTY_PER_ITEM) {
        return res.status(400).json({ success: false, message: `Quantity must be between 1 and ${MAX_QTY_PER_ITEM}` });
      }
      requested.set(id, (requested.get(id) || 0) + quantity);
      if (requested.get(id) > MAX_QTY_PER_ITEM) return res.status(400).json({ success: false, message: `Maximum quantity per product is ${MAX_QTY_PER_ITEM}` });
    }
    const totalUnits = [...requested.values()].reduce((sum, qty) => sum + qty, 0);
    if (totalUnits > MAX_TOTAL_UNITS) {
      return res.status(400).json({ success: false, message: `Cash on Delivery orders can have up to ${MAX_TOTAL_UNITS} pieces. For bigger orders, pay online or message us on WhatsApp.` });
    }

    const productIds = [...requested.keys()];
    const dbProducts = await Product.find({ _id: { $in: productIds }, active: true }).lean();
    if (dbProducts.length !== productIds.length) return res.status(400).json({ success: false, message: 'One or more products are unavailable' });

    const productMap = new Map(dbProducts.map((p) => [p._id.toString(), p]));
    let subtotal = 0;
    const resolvedItems = [];

    for (const [id, quantity] of requested.entries()) {
      const product = productMap.get(id);
      if (!product?.cod_available) {
        return res.status(400).json({ success: false, message: `Cash on Delivery is not available for "${product?.name || 'an item'}".` });
      }
      if (quantity > Number(product.stock || 0)) {
        return res.status(409).json({ success: false, message: `Insufficient stock for "${product.name}".` });
      }
      const unitPrice = productUnitPrice(product);
      if (!Number.isFinite(unitPrice) || unitPrice <= 0) return res.status(409).json({ success: false, message: `Invalid price for "${product.name}"` });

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
      if (await Order.exists(priorUseQuery)) return res.status(400).json({ success: false, message: 'You have already used this coupon code' });

      const coupon = await Coupon.findOne({ code: normalizedCode, isActive: true }).lean();
      if (!coupon || (coupon.validUntil && coupon.validUntil < new Date()) || (coupon.maxUses !== null && coupon.usageCount >= coupon.maxUses)) {
        return res.status(400).json({ success: false, message: 'Invalid or expired coupon code' });
      }
      if (subtotal < Number(coupon.minOrderValue || 0)) {
        return res.status(400).json({ success: false, message: `Minimum order value ₹${coupon.minOrderValue} required for this coupon` });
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
    if (serverAmount <= 0) return res.status(400).json({ success: false, message: 'Computed order amount must be greater than 0' });

    const codOrderId = `COD_${Date.now()}_${crypto.randomBytes(12).toString('hex').toUpperCase()}`;

    const order = await createCodOrderTransaction({
      orderId: codOrderId,
      amount: serverAmount,
      currency: 'INR',
      paymentMethod: 'cod',
      ageConfirmed: true,
      isGuest,
      shippingCharges: serverShipping,
      couponCode: appliedCouponCode,
      discountAmount: serverDiscount,
      items: resolvedItems,
      customer: sanitizedCustomer,
      accessTokenHash: access.hash,
      ...(access.checkoutHash ? { checkoutTokenHash: access.checkoutHash } : {}),
    });

    try {
      await sendOrderConfirmationOnce(order._id, 'cod');
    } catch (err) {
      console.error('[email] Failed to send COD confirmation:', err?.message || err);
    }

    return res.status(201).json({
      success: true,
      orderId: order.orderId,
      dbOrderId: order._id.toString(),
      amount: serverAmount,
      orderAccessToken: access.token,
    });
  } catch (error) {
    console.error('[create-cod] Error:', error?.message || error);
    if (error instanceof OrderBusinessError) {
      if (error.code === 'DUPLICATE_ORDER') {
        const access = resolveCheckoutAccess(req);
        if (access.checkoutHash) {
          const existing = await Order.findOne({ checkoutTokenHash: access.checkoutHash }).select('+checkoutTokenHash');
          if (existing?.paymentMethod === 'cod') {
            return res.status(200).json({
              success: true,
              orderId: existing.orderId,
              dbOrderId: existing._id.toString(),
              amount: existing.amount,
              orderAccessToken: access.token,
              idempotentReplay: true,
            });
          }
        }
      }
      return res.status(error.status || 409).json({ success: false, message: error.message });
    }
    return res.status(500).json({ success: false, message: 'Failed to create COD order' });
  }
}

// Small JSON bodies only: caps memory and CPU spent on oversized requests.
export const config = { api: { bodyParser: { sizeLimit: '64kb' } } };
