import mongoose from 'mongoose';
import { verifyAdmin } from '../../lib/authMiddleware';
import connectDB from '../../lib/mongodb';
import Category from '../../models/Category';
import { sanitizeHTML } from '../../lib/security';
import { slugify } from '../../lib/slug';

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

async function revalidateCategoryPages(res, names = []) {
  if (typeof res.revalidate !== 'function') return;
  const paths = new Set(['/', '/collections']);
  names.filter(Boolean).forEach((name) => {
    const categorySlug = slugify(name);
    if (categorySlug) paths.add(`/collections/${categorySlug}`);
  });
  for (const path of paths) {
    try {
      await res.revalidate(path);
    } catch (error) {
      console.warn(`[categories] Revalidation failed for ${path}:`, error?.message || error);
    }
  }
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
        await revalidateCategoryPages(res, [category.name]);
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
        const existing = await Category.findById(id).select('name').lean();
        if (!existing) return res.status(404).json({ success: false, message: 'Category not found' });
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

        const category = await Category.findByIdAndUpdate(id, { $set: updates }, { returnDocument: 'after', runValidators: true });
        if (!category) return res.status(404).json({ success: false, message: 'Category not found' });
        await revalidateCategoryPages(res, [existing.name, category.name]);
        return res.status(200).json({ success: true, message: 'Category updated successfully', data: category });
      } catch (error) {
        if (error?.code === 11000) return res.status(409).json({ success: false, message: 'Category with this name already exists' });
        return res.status(400).json({ success: false, message: error.message || 'Invalid category data' });
      }
    }

    // Bulk reorder: { orders: [{ id, order }, …] } saved in one write and one
    // revalidation pass. One PUT per category used to stop part-way through
    // when a single request was slow, leaving the order half-saved.
    if (method === 'PATCH') {
      try {
        const orders = req.body?.orders;
        if (!Array.isArray(orders) || orders.length === 0 || orders.length > 200) {
          throw new Error('orders must be a non-empty list');
        }
        const operations = orders.map((item) => {
          if (!mongoose.Types.ObjectId.isValid(String(item?.id || ''))) throw new Error('Valid category ID is required');
          return {
            updateOne: {
              filter: { _id: item.id },
              update: { $set: { order: normalizeOrder(item.order) } },
            },
          };
        });

        const result = await Category.bulkWrite(operations, { ordered: true });
        if (result.matchedCount !== operations.length) {
          return res.status(404).json({ success: false, message: 'Some categories no longer exist — refresh and try again' });
        }
        await revalidateCategoryPages(res);
        return res.status(200).json({ success: true, message: 'Category order updated' });
      } catch (error) {
        return res.status(400).json({ success: false, message: error.message || 'Invalid category order' });
      }
    }

    if (method === 'DELETE') {
      const { id } = query;
      if (!mongoose.Types.ObjectId.isValid(String(id || ''))) return res.status(400).json({ success: false, message: 'Valid category ID is required' });
      const category = await Category.findByIdAndDelete(id);
      if (!category) return res.status(404).json({ success: false, message: 'Category not found' });
      await revalidateCategoryPages(res, [category.name]);
      return res.status(200).json({ success: true, message: 'Category deleted successfully', data: category });
    }

    res.setHeader('Allow', ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);
    return res.status(405).json({ success: false, message: `Method ${method} not allowed` });
  } catch (error) {
    console.error('[categories] Error:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
}
