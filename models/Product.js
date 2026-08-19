import mongoose from 'mongoose';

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
    featured: { type: Boolean, default: false },
    stock: { type: Number, default: 0, min: [0, 'Stock cannot be negative'], max: [99999, 'Stock is too large'] },
    shipping_charges: { type: Number, default: null, min: [0, 'Shipping cannot be negative'], max: [1_000_000, 'Shipping is too large'] },
    cod_available: { type: Boolean, default: false },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

ProductSchema.index({ category: 1, createdAt: -1 });
ProductSchema.index({ featured: 1 });
ProductSchema.index({ name: 'text', description: 'text' });

export default mongoose.models.Product || mongoose.model('Product', ProductSchema);
