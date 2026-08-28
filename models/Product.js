import mongoose from 'mongoose';
import { slugify } from '../lib/slug';

const moneyStringValidator = {
  validator: (value) => /^\d+(?:\.\d{1,2})?$/.test(String(value || '').trim()) && Number(value) > 0 && Number(value) <= 10_000_000,
  message: 'Price must be a positive amount with at most 2 decimal places',
};

const ProductSchema = new mongoose.Schema(
  {
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      maxlength: [50, 'Category cannot exceed 50 characters'],
    },
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    // NOTE: no field-level `index` / `unique` / `sparse` here on purpose. The
    // slug index is declared once, with the other indexes, at the bottom of this
    // file. Declaring it in both places produced Mongoose's
    // "Duplicate schema index on {slug:1}" warning on every build.
    slug: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: [80, 'Slug cannot exceed 80 characters'],
      match: [/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug may only contain lowercase letters, numbers and hyphens'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },
    image: {
      type: String,
      maxlength: 2048,
      required: function requiredImage() {
        return !this.images || this.images.length === 0;
      },
    },
    images: {
      type: [{ type: String, maxlength: 2048 }],
      default: [],
      validate: { validator: (value) => value.length <= 5, message: 'Maximum 5 images allowed' },
    },
    cloudinaryIds: {
      type: [{ type: String, maxlength: 255 }],
      default: [],
      validate: { validator: (value) => value.length <= 5, message: 'Maximum 5 image IDs allowed' },
    },
    cloudinaryId: { type: String, default: '', maxlength: 255 },
    price: {
      type: String,
      required: [true, 'Price is required'],
      trim: true,
      validate: moneyStringValidator,
    },
    salePrice: {
      type: String,
      trim: true,
      default: null,
      validate: {
        validator: function validateSalePrice(value) {
          if (value === null || value === undefined || value === '') return true;
          if (!/^\d+(?:\.\d{1,2})?$/.test(String(value).trim())) return false;
          const sale = Number(value);
          const regular = Number(this.price);
          return Number.isFinite(sale) && sale > 0 && sale <= 10_000_000 && (!Number.isFinite(regular) || sale < regular);
        },
        message: 'Sale price must be a positive amount lower than regular price',
      },
    },
    // ---- Optional detail fields. They power rich results and answer-engine
    // ---- questions ("what size is it?", "how do I wash it?"). Safe to leave blank.
    dimensions: { type: String, trim: true, default: '', maxlength: 120 },
    material: { type: String, trim: true, default: '', maxlength: 160 },
    careInstructions: { type: String, trim: true, default: '', maxlength: 300 },
    madeToOrderDays: { type: Number, default: null, min: 0, max: 120 },

    featured: { type: Boolean, default: false },
    stock: { type: Number, default: 0, min: [0, 'Stock cannot be negative'], max: [99999, 'Stock is too large'] },
    shipping_charges: { type: Number, default: null, min: [0, 'Shipping cannot be negative'], max: [1_000_000, 'Shipping is too large'] },
    cod_available: { type: Boolean, default: false },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// ---------------------------------------------------------------------------
// Auto-generate a unique slug whenever a product is created or renamed.
// ---------------------------------------------------------------------------
// NOTE ON SEO: once a slug is assigned it is deliberately NOT regenerated when a
// product is renamed. Changing a live URL throws away the ranking it has built up
// and creates a 404 unless you add a redirect. If you really want a new URL, clear
// the slug field on the document and save — it will be regenerated from the name.
ProductSchema.pre('validate', async function ensureSlug(next) {
  try {
    if (this.slug) return next();

    const base = slugify(this.name) || 'product';
    let candidate = base;
    let suffix = 2;

    // eslint-disable-next-line no-await-in-loop
    while (await this.constructor.exists({ slug: candidate, _id: { $ne: this._id } })) {
      candidate = `${base}-${suffix}`;
      suffix += 1;
      if (suffix > 100) {
        candidate = `${base}-${Date.now().toString(36)}`;
        break;
      }
    }

    this.slug = candidate;
    return next();
  } catch (error) {
    return next(error);
  }
});

// findByIdAndUpdate / findOneAndUpdate bypass document middleware, so the admin
// update route needs its own hook or renamed products would never get a slug.
ProductSchema.pre('findOneAndUpdate', async function ensureSlugOnUpdate(next) {
  try {
    const update = this.getUpdate() || {};
    const set = update.$set || update;
    if (set.slug) return next();

    const existing = await this.model.findOne(this.getQuery()).select('slug name').lean();
    if (existing?.slug) return next();

    const base = slugify(set.name || existing?.name) || 'product';
    let candidate = base;
    let suffix = 2;
    // eslint-disable-next-line no-await-in-loop
    while (await this.model.exists({ slug: candidate, _id: { $ne: existing?._id } })) {
      candidate = `${base}-${suffix}`;
      suffix += 1;
      if (suffix > 100) {
        candidate = `${base}-${Date.now().toString(36)}`;
        break;
      }
    }

    if (update.$set) update.$set.slug = candidate;
    else update.slug = candidate;
    this.setUpdate(update);
    return next();
  } catch (error) {
    return next(error);
  }
});

// sparse so legacy docs without a slug don't collide on null
ProductSchema.index({ slug: 1 }, { unique: true, sparse: true });
ProductSchema.index({ category: 1, createdAt: -1 });
ProductSchema.index({ featured: 1 });
ProductSchema.index({ name: 'text', description: 'text' });

export default mongoose.models.Product || mongoose.model('Product', ProductSchema);