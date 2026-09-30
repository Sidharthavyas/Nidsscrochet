// pages/api/testimonials/admin.js
// Admin moderation for general customer reviews. Every method requires the
// existing admin session (lib/authMiddleware verifyAdmin); middleware.js also
// guards the mutating methods on this path.
//
//   GET    ?status=pending|approved|featured|all   → list with admin-only details
//   PATCH  { id, action }                          → approve | unapprove | feature | unfeature
//   DELETE ?id=                                    → reject / delete (and remove its photo)

import mongoose from 'mongoose';
import connectDB from '../../../lib/mongodb';
import Testimonial from '../../../models/Testimonial';
import { verifyAdmin } from '../../../lib/authMiddleware';
import { MAX_FEATURED_TESTIMONIALS } from '../../../lib/testimonials';
import { deleteTestimonialPhoto, revalidateTestimonialPages } from '../../../lib/testimonialServer';

const STATUS_FILTERS = {
  pending: { approved: false },
  approved: { approved: true },
  featured: { approved: true, featured: true },
  all: {},
};

const ACTIONS = new Set(['approve', 'unapprove', 'feature', 'unfeature']);

function adminView(doc) {
  return {
    _id: String(doc._id),
    name: doc.name,
    rating: doc.rating,
    comment: doc.comment,
    photoUrl: doc.photo?.url || null,
    verifiedPurchase: Boolean(doc.verifiedPurchase),
    verifiedOrderId: doc.verifiedOrderId || null,
    signedIn: Boolean(doc.clerkUserId),
    approved: Boolean(doc.approved),
    featured: Boolean(doc.featured),
    approvedAt: doc.approvedAt || null,
    featuredAt: doc.featuredAt || null,
    createdAt: doc.createdAt,
  };
}

async function counts() {
  const [pending, approved, featured] = await Promise.all([
    Testimonial.countDocuments(STATUS_FILTERS.pending),
    Testimonial.countDocuments(STATUS_FILTERS.approved),
    Testimonial.countDocuments(STATUS_FILTERS.featured),
  ]);
  return { pending, approved, featured, maxFeatured: MAX_FEATURED_TESTIMONIALS };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  const auth = verifyAdmin(req);
  if (!auth.valid) return res.status(401).json({ success: false, message: auth.error || 'Unauthorized' });

  try {
    await connectDB();

    if (req.method === 'GET') {
      const status = Object.prototype.hasOwnProperty.call(STATUS_FILTERS, req.query.status) ? req.query.status : 'pending';
      const sort = status === 'featured' ? { featuredAt: -1 } : { createdAt: -1 };
      const docs = await Testimonial.find(STATUS_FILTERS[status])
        .sort(sort)
        .limit(200)
        .select('+verifiedOrderId +clerkUserId')
        .lean();
      return res.status(200).json({ success: true, data: docs.map(adminView), counts: await counts() });
    }

    if (req.method === 'PATCH') {
      const { id, action } = req.body || {};
      if (!mongoose.Types.ObjectId.isValid(String(id || ''))) return res.status(400).json({ success: false, message: 'Valid review id is required' });
      if (!ACTIONS.has(action)) return res.status(400).json({ success: false, message: 'Unknown action' });

      const review = await Testimonial.findById(id).select('+verifiedOrderId +clerkUserId');
      if (!review) return res.status(404).json({ success: false, message: 'Review not found' });

      if (action === 'approve') {
        review.approved = true;
        review.approvedAt = review.approvedAt || new Date();
      } else if (action === 'unapprove') {
        // Hiding a review also takes it off the homepage.
        review.approved = false;
        review.featured = false;
        review.featuredAt = null;
      } else if (action === 'feature') {
        if (!review.approved) return res.status(400).json({ success: false, message: 'Approve this review before featuring it.' });
        if (!review.featured) {
          const featuredCount = await Testimonial.countDocuments(STATUS_FILTERS.featured);
          if (featuredCount >= MAX_FEATURED_TESTIMONIALS) {
            return res.status(409).json({
              success: false,
              message: `The homepage already shows ${MAX_FEATURED_TESTIMONIALS} featured reviews. Remove one before featuring another.`,
            });
          }
          review.featured = true;
          review.featuredAt = new Date();
        }
      } else if (action === 'unfeature') {
        review.featured = false;
        review.featuredAt = null;
      }

      await review.save();
      await revalidateTestimonialPages(res);
      return res.status(200).json({ success: true, data: adminView(review.toObject()), counts: await counts() });
    }

    if (req.method === 'DELETE') {
      const { id } = req.query;
      if (!mongoose.Types.ObjectId.isValid(String(id || ''))) return res.status(400).json({ success: false, message: 'Valid review id is required' });
      const deleted = await Testimonial.findByIdAndDelete(id).lean();
      if (!deleted) return res.status(404).json({ success: false, message: 'Review not found' });
      await deleteTestimonialPhoto(deleted.photo?.publicId);
      if (deleted.approved) await revalidateTestimonialPages(res);
      return res.status(200).json({ success: true, message: 'Review deleted', counts: await counts() });
    }

    res.setHeader('Allow', ['GET', 'PATCH', 'DELETE']);
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  } catch (error) {
    console.error('[testimonials/admin] Error:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
}
