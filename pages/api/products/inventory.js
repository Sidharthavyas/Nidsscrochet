import mongoose from 'mongoose';
import connectDB from '../../../lib/mongodb';
import Product from '../../../models/Product';
import { verifyAdmin } from '../../../lib/authMiddleware';
import { slugify } from '../../../lib/slug';

async function revalidateInventoryPages(res, product) {
  if (typeof res.revalidate !== 'function' || !product) return;
  const paths = new Set([
    '/',
    '/collections',
    `/product/${product.slug || product._id.toString()}`,
  ]);
  const categorySlug = slugify(product.category);
  if (categorySlug) paths.add(`/collections/${categorySlug}`);

  for (const path of paths) {
    try {
      // eslint-disable-next-line no-await-in-loop
      await res.revalidate(path);
    } catch (error) {
      console.warn(`[inventory] Revalidation failed for ${path}:`, error?.message || error);
    }
  }
}

export default async function handler(req, res) {
  if (req.method !== 'PUT') return res.status(405).json({ success: false, message: 'Method not allowed' });
  res.setHeader('Cache-Control', 'no-store');

  const auth = verifyAdmin(req);
  if (!auth.valid) return res.status(401).json({ success: false, message: auth.error || 'Unauthorized' });

  try {
    await connectDB();
    const { id, stock } = req.body || {};
    if (!mongoose.Types.ObjectId.isValid(String(id || '')) || stock === undefined) {
      return res.status(400).json({ success: false, message: 'Valid product ID and stock value are required' });
    }

    const stockNum = Number(stock);
    if (!Number.isInteger(stockNum) || stockNum < 0 || stockNum > 99999) {
      return res.status(400).json({ success: false, message: 'Stock must be a whole number between 0 and 99999' });
    }

    const updatedProduct = await Product.findByIdAndUpdate(
      id,
      { $set: { stock: stockNum } },
      { new: true, runValidators: true }
    );
    if (!updatedProduct) return res.status(404).json({ success: false, message: 'Product not found' });

    await revalidateInventoryPages(res, updatedProduct);
    return res.status(200).json({ success: true, data: updatedProduct });
  } catch (error) {
    console.error('[inventory] Error:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Server error updating inventory' });
  }
}
