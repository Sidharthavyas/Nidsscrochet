import mongoose from 'mongoose';
import { verifyAdmin } from '../../lib/authMiddleware';
import connectDB from '../../lib/mongodb';
import Category from '../../models/Category';
import { sanitizeHTML } from '../../lib/security';

function normalizeName(value) {
  const name = sanitizeHTML(String(value || '')).trim().slice(0, 50);
  if (!name) throw new Error('Category name is required');
  return name;
}

function makeSlug(name) {
  const slug = name.toLowerCase().replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-').slice(0, 64);
  if (!slug) throw new Error('Category name must contain letters or numbers');
  return slug;
}

function normalizeOrder(value) {
  const number = Number(value ?? 0);
  if (!Number.isInteger(number) || number < -10000 || number > 10000) throw new Error('Invalid category order');
  return number;
}

export default async function handler(req, res) {
  const { method, query } = req;
  if (method === 'OPTIONS') return res.status(204).end();

  try {
    await connectDB();

    if (method === 'GET') {
      const categories = await Category.find({ active: true }).sort({ order: 1, name: 1 }).limit(200).lean();
      return res.status(200).json({ success: true, count: categories.length, data: categories });
    }

    const auth = verifyAdmin(req);
    if (!auth.valid) return res.status(401).json({ success: false, message: auth.error || 'Unauthorized' });

    if (method === 'POST') {
      try {
        const name = normalizeName(req.body?.name);
        const slug = makeSlug(name);
        const icon = sanitizeHTML(String(req.body?.icon || '🎨')).trim().slice(0, 32) || '🎨';
        const order = normalizeOrder(req.body?.order);
        const category = await Category.create({ name, slug, icon, order, active: true });
        return res.status(201).json({ success: true, message: 'Category created successfully', data: category });
      } catch (error) {
        if (error?.code === 11000) return res.status(409).json({ success: false, message: 'Category with this name already exists' });
        return res.status(400).json({ success: false, message: error.message || 'Invalid category data' });
      }
    }

    if (method === 'PUT') {
      const { id } = req.body || {};
      if (!mongoose.Types.ObjectId.isValid(String(id || ''))) return res.status(400).json({ success: false, message: 'Valid category ID is required' });

      try {
        const updates = {};
        if (req.body.name !== undefined) {
          updates.name = normalizeName(req.body.name);
          updates.slug = makeSlug(updates.name);
        }
        if (req.body.icon !== undefined) updates.icon = sanitizeHTML(String(req.body.icon || '')).trim().slice(0, 32) || '🎨';
        if (req.body.order !== undefined) updates.order = normalizeOrder(req.body.order);
        if (req.body.active !== undefined) {
          if (typeof req.body.active !== 'boolean') throw new Error('active must be a boolean');
          updates.active = req.body.active;
        }

        const category = await Category.findByIdAndUpdate(id, { $set: updates }, { new: true, runValidators: true });
        if (!category) return res.status(404).json({ success: false, message: 'Category not found' });
        return res.status(200).json({ success: true, message: 'Category updated successfully', data: category });
      } catch (error) {
        if (error?.code === 11000) return res.status(409).json({ success: false, message: 'Category with this name already exists' });
        return res.status(400).json({ success: false, message: error.message || 'Invalid category data' });
      }
    }

    if (method === 'DELETE') {
      const { id } = query;
      if (!mongoose.Types.ObjectId.isValid(String(id || ''))) return res.status(400).json({ success: false, message: 'Valid category ID is required' });
      const category = await Category.findByIdAndDelete(id);
      if (!category) return res.status(404).json({ success: false, message: 'Category not found' });
      return res.status(200).json({ success: true, message: 'Category deleted successfully', data: category });
    }

    res.setHeader('Allow', ['GET', 'POST', 'PUT', 'DELETE']);
    return res.status(405).json({ success: false, message: `Method ${method} not allowed` });
  } catch (error) {
    console.error('[categories] Error:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
}
