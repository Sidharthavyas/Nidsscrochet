import mongoose from 'mongoose';
import { verifyAdmin } from '../../lib/authMiddleware';
import connectDB from '../../lib/mongodb';
import Coupon from '../../models/Coupon';

function parseBoolean(value, field) {
  if (typeof value === 'boolean') return value;
  if (value === 'true') return true;
  if (value === 'false') return false;
  throw new Error(`${field} must be a boolean`);
}

function parseCouponInput(body, partial = false, currentType = null) {
  const updates = {};
  if (!partial || body.code !== undefined) {
    const code = String(body.code || '').trim().toUpperCase();
    if (!code || code.length > 64 || !/^[A-Z0-9_-]+$/.test(code)) throw new Error('Coupon code must use only letters, numbers, _ or -');
    updates.code = code;
  }
  if (!partial || body.discountType !== undefined) {
    if (!['percentage', 'fixed'].includes(body.discountType)) throw new Error('Invalid discount type');
    updates.discountType = body.discountType;
  }
  if (!partial || body.discountValue !== undefined) {
    const value = Number(body.discountValue);
    const effectiveType = updates.discountType || currentType || body.discountType;
    if (!Number.isFinite(value) || value < 0 || value > 10_000_000 || (effectiveType === 'percentage' && value > 100)) throw new Error('Invalid discount value');
    updates.discountValue = value;
  }
  if (body.minOrderValue !== undefined) {
    const value = Number(body.minOrderValue);
    if (!Number.isFinite(value) || value < 0 || value > 10_000_000) throw new Error('Invalid minimum order value');
    updates.minOrderValue = value;
  }
  if (body.isActive !== undefined) updates.isActive = parseBoolean(body.isActive, 'isActive');
  if (body.maxUses !== undefined) {
    if (body.maxUses === '' || body.maxUses === null) updates.maxUses = null;
    else {
      const value = Number(body.maxUses);
      if (!Number.isInteger(value) || value < 1 || value > 1_000_000) throw new Error('Invalid max uses');
      updates.maxUses = value;
    }
  }
  if (body.validUntil !== undefined) {
    if (!body.validUntil) updates.validUntil = null;
    else {
      const value = new Date(body.validUntil);
      if (Number.isNaN(value.getTime())) throw new Error('Invalid expiry date');
      updates.validUntil = value;
    }
  }
  return updates;
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') return res.status(204).end();
  const auth = verifyAdmin(req);
  if (!auth.valid) return res.status(401).json({ success: false, message: auth.error || 'Unauthorized' });

  try {
    await connectDB();

    if (req.method === 'GET') {
      const coupons = await Coupon.find({}).sort({ createdAt: -1 }).limit(500).lean();
      return res.status(200).json({ success: true, count: coupons.length, data: coupons });
    }

    if (req.method === 'POST') {
      let data;
      try { data = parseCouponInput(req.body || {}); }
      catch (error) { return res.status(400).json({ success: false, message: error.message }); }
      const coupon = await Coupon.create(data);
      return res.status(201).json({ success: true, message: 'Coupon created successfully', data: coupon });
    }

    if (req.method === 'PUT') {
      const { id } = req.body || {};
      if (!mongoose.Types.ObjectId.isValid(String(id || ''))) return res.status(400).json({ success: false, message: 'Valid coupon ID is required' });
      const existing = await Coupon.findById(id).lean();
      if (!existing) return res.status(404).json({ success: false, message: 'Coupon not found' });
      let updates;
      try { updates = parseCouponInput(req.body || {}, true, existing.discountType); }
      catch (error) { return res.status(400).json({ success: false, message: error.message }); }
      delete updates.code; // code identity is immutable after creation
      const coupon = await Coupon.findByIdAndUpdate(id, { $set: updates }, { returnDocument: 'after', runValidators: true });
      if (!coupon) return res.status(404).json({ success: false, message: 'Coupon not found' });
      return res.status(200).json({ success: true, message: 'Coupon updated successfully', data: coupon });
    }

    if (req.method === 'DELETE') {
      const { id } = req.query;
      if (!mongoose.Types.ObjectId.isValid(String(id || ''))) return res.status(400).json({ success: false, message: 'Valid coupon ID is required' });
      const coupon = await Coupon.findByIdAndDelete(id);
      if (!coupon) return res.status(404).json({ success: false, message: 'Coupon not found' });
      return res.status(200).json({ success: true, message: 'Coupon deleted successfully', data: coupon });
    }

    return res.status(405).json({ success: false, message: 'Method not allowed' });
  } catch (error) {
    console.error('[coupons] Error:', error?.message || error);
    if (error.code === 11000) return res.status(409).json({ success: false, message: 'Coupon code already exists' });
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
}
