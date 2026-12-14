import connectDB from '../../../lib/mongodb';
import Coupon from '../../../models/Coupon';
import { enforceRateLimit } from '../../../lib/rateLimit';

export default async function handler(req, res) {
  const origin = req.headers.origin;
  const allowedOrigins = [process.env.NEXT_PUBLIC_SITE_URL || 'https://www.nidsscrochet.in', 'http://localhost:3000'];
  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ success: false, message: 'Method not allowed' });

  const allowed = await enforceRateLimit(req, res, {
    keyPrefix: 'coupon_validate',
    points: 8,
    duration: 5 * 60,
    blockDuration: 5 * 60,
    message: 'Too many coupon attempts. Please try again later.',
  });
  if (!allowed) return;

  try {
    await connectDB();
    const code = String(req.body?.code || '').trim().toUpperCase().slice(0, 64);
    const orderValue = req.body?.orderValue === undefined ? null : Number(req.body.orderValue);
    if (!code) return res.status(400).json({ success: false, message: 'Please provide a coupon code' });
    if (orderValue !== null && (!Number.isFinite(orderValue) || orderValue < 0 || orderValue > 10_000_000)) {
      return res.status(400).json({ success: false, message: 'Invalid order value' });
    }

    const now = new Date();
    const coupon = await Coupon.findOne({
      code,
      isActive: true,
      $and: [
        { $or: [{ validUntil: null }, { validUntil: { $gt: now } }] },
        { $or: [{ maxUses: null }, { $expr: { $lt: ['$usageCount', '$maxUses'] } }] },
      ],
    }).lean();

    if (!coupon) return res.status(400).json({ success: false, message: 'This coupon code is invalid or expired' });
    if (orderValue !== null && orderValue < coupon.minOrderValue) {
      return res.status(400).json({ success: false, message: `Order must be at least ₹${coupon.minOrderValue} to use this coupon` });
    }

    let discountAmount = 0;
    if (orderValue !== null) {
      discountAmount = coupon.discountType === 'percentage'
        ? Math.floor(orderValue * (coupon.discountValue / 100))
        : Math.min(coupon.discountValue, orderValue);
    }

    return res.status(200).json({
      success: true,
      data: {
        code: coupon.code,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        discountAmount,
        _id: coupon._id,
      },
    });
  } catch (error) {
    console.error('[coupon/validate] Error:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Internal server error while validating coupon' });
  }
}

// Small JSON bodies only: caps memory and CPU spent on oversized requests.
export const config = { api: { bodyParser: { sizeLimit: '64kb' } } };
