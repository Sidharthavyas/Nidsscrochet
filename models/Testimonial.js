import mongoose from 'mongoose';

// General customer reviews about the overall Nidsscrochet experience.
// Deliberately separate from models/Review.js (per-product reviews): there is
// no productId here, and nothing in this model is read by the product pages.
//
// Moderation fields (approved, featured, verifiedPurchase) are only ever set by
// server code — the public submit endpoint whitelists the fields it copies
// from the request, so a browser can never publish or feature its own review.

const PhotoSchema = new mongoose.Schema(
  {
    url: { type: String, trim: true, maxlength: 2048 },
    publicId: { type: String, trim: true, maxlength: 256 },
  },
  { _id: false }
);

const TestimonialSchema = new mongoose.Schema(
  {
    // Text is stored HTML-escaped (lib/security sanitizeHTML), so the stored
    // limits leave headroom for entities. The API enforces the visible limits
    // (60 / 1000 characters) on what the customer actually typed.
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: [120, 'Name is too long'],
    },
    rating: {
      type: Number,
      required: [true, 'Rating is required'],
      min: [1, 'Rating must be at least 1'],
      max: [5, 'Rating cannot exceed 5'],
      validate: { validator: Number.isInteger, message: 'Rating must be a whole number' },
    },
    comment: {
      type: String,
      required: [true, 'Review is required'],
      trim: true,
      minlength: [10, 'Review must be at least 10 characters'],
      maxlength: [1600, 'Review is too long'],
    },
    photo: { type: PhotoSchema, default: undefined },

    // Set when the reviewer was signed in with Clerk. Never exposed publicly.
    clerkUserId: { type: String, maxlength: 128, select: false },

    // The order number that verified this review, when one was supplied and
    // matched. Admin-only: the public API never selects it.
    verifiedOrderId: { type: String, trim: true, maxlength: 100, select: false },
    verifiedPurchase: { type: Boolean, default: false },

    approved: { type: Boolean, default: false },
    approvedAt: { type: Date, default: null },
    featured: { type: Boolean, default: false },
    featuredAt: { type: Date, default: null },

    // Spam / duplicate protection. Both are one-way hashes; neither the raw IP
    // nor the raw text fingerprint is stored.
    ipHash: { type: String, maxlength: 64, select: false },
    contentHash: { type: String, maxlength: 64, select: false },
  },
  { timestamps: true }
);

// Public listing: newest approved first.
TestimonialSchema.index({ approved: 1, createdAt: -1 });
// Homepage: featured + approved, most recently featured first.
TestimonialSchema.index({ featured: 1, approved: 1, featuredAt: -1 });
// Duplicate checks.
TestimonialSchema.index({ contentHash: 1, createdAt: -1 });
TestimonialSchema.index({ ipHash: 1, approved: 1 });

// One review per signed-in account and one per verified order. Partial indexes
// so guest reviews (no clerkUserId / no order) are unaffected.
TestimonialSchema.index(
  { clerkUserId: 1 },
  { unique: true, partialFilterExpression: { clerkUserId: { $type: 'string' } } }
);
TestimonialSchema.index(
  { verifiedOrderId: 1 },
  { unique: true, partialFilterExpression: { verifiedOrderId: { $type: 'string' } } }
);

export default mongoose.models.Testimonial || mongoose.model('Testimonial', TestimonialSchema);
