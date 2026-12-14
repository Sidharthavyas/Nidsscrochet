import mongoose from 'mongoose';
import { getAuth } from '@clerk/nextjs/server';
import connectDB from '../../lib/mongodb';
import Review from '../../models/Review';
import Order from '../../models/Order';
import Product from '../../models/Product';
import { verifyAdmin } from '../../lib/authMiddleware';
import { enforceRateLimit } from '../../lib/rateLimit';
import { sanitizeHTML } from '../../lib/security';

export default async function handler(req, res) {
  try {
    await connectDB();
  } catch (error) {
    console.error('[reviews] Database unavailable:', error?.message || error);
    return res.status(503).json({ success: false, message: 'Service temporarily unavailable' });
  }

  if (req.method === 'GET') {
    try {
      const { productId } = req.query;
      if (!mongoose.Types.ObjectId.isValid(String(productId || ''))) {
        return res.status(400).json({ success: false, message: 'Valid productId is required' });
      }
      const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 50));
      // Public endpoint: never expose reviewers' Clerk account ids.
      const reviews = await Review.find({ productId })
        .select('-clerkUserId')
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean();
      const stats = await Review.aggregate([
        { $match: { productId: new mongoose.Types.ObjectId(productId) } },
        { $group: { _id: '$rating', count: { $sum: 1 } } },
      ]);
      const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
      let reviewCount = 0;
      let total = 0;
      for (const row of stats) {
        distribution[row._id] = row.count;
        reviewCount += row.count;
        total += row._id * row.count;
      }
      const averageRating = reviewCount ? Math.round((total / reviewCount) * 10) / 10 : 0;
      return res.status(200).json({ success: true, reviews, averageRating, reviewCount, distribution });
    } catch (error) {
      console.error('[reviews/get] Error:', error?.message || error);
      return res.status(500).json({ success: false, message: 'Failed to fetch reviews' });
    }
  }

  if (req.method === 'POST') {
    const { userId } = getAuth(req);
    if (!userId) return res.status(401).json({ success: false, message: 'Sign in to leave a review' });

    const allowed = await enforceRateLimit(req, res, {
      keyPrefix: 'review_submit',
      points: 3,
      duration: 60 * 60,
      key: userId,
      message: 'Too many review submissions. Please try again later.',
    });
    if (!allowed) return;

    try {
      const { productId, name, rating, comment } = req.body || {};
      if (!mongoose.Types.ObjectId.isValid(String(productId || ''))) return res.status(400).json({ success: false, message: 'Valid productId is required' });
      if (!(await Product.exists({ _id: productId, active: true }))) return res.status(404).json({ success: false, message: 'Product not found' });

      const purchased = await Order.exists({
        'customer.clerkUserId': userId,
        'items.productId': String(productId),
        $or: [
          {
            paymentMethod: 'online',
            paymentVerified: true,
            status: { $in: ['paid', 'processing', 'shipped', 'delivered'] },
          },
          { paymentMethod: 'cod', status: 'delivered' },
        ],
      });
      if (!purchased) return res.status(403).json({ success: false, message: 'Only customers who purchased this product can review it' });

      if (typeof name !== 'string' || !name.trim() || name.trim().length > 80) return res.status(400).json({ success: false, message: 'A valid name is required' });
      const ratingNum = Number(rating);
      if (!Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 5) return res.status(400).json({ success: false, message: 'Rating must be an integer between 1 and 5' });

      const sanitizedName = sanitizeHTML(name).trim().slice(0, 80);
      const sanitizedComment = typeof comment === 'string' ? sanitizeHTML(comment).trim().slice(0, 1000) : '';
      const review = await Review.create({ productId, clerkUserId: userId, name: sanitizedName, rating: ratingNum, comment: sanitizedComment });
      const { clerkUserId: _omit, ...publicReview } = review.toObject();
      return res.status(201).json({ success: true, review: publicReview });
    } catch (error) {
      console.error('[reviews/post] Error:', error?.message || error);
      if (error.code === 11000) return res.status(409).json({ success: false, message: 'You have already reviewed this product' });
      if (error.name === 'ValidationError') return res.status(400).json({ success: false, message: 'Invalid review data' });
      return res.status(500).json({ success: false, message: 'Failed to submit review' });
    }
  }

  if (req.method === 'DELETE') {
    const auth = verifyAdmin(req);
    if (!auth.valid) return res.status(401).json({ success: false, message: auth.error || 'Unauthorized' });
    const { id } = req.query;
    if (!mongoose.Types.ObjectId.isValid(String(id || ''))) return res.status(400).json({ success: false, message: 'Valid review id is required' });
    const deleted = await Review.findByIdAndDelete(id);
    if (!deleted) return res.status(404).json({ success: false, message: 'Review not found' });
    return res.status(200).json({ success: true, message: 'Review deleted' });
  }

  res.setHeader('Allow', ['GET', 'POST', 'DELETE']);
  return res.status(405).json({ success: false, message: 'Method not allowed' });
}

// Small JSON bodies only: caps memory and CPU spent on oversized requests.
export const config = { api: { bodyParser: { sizeLimit: '64kb' } } };
