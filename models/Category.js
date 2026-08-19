import mongoose from 'mongoose';

const CategorySchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Category name is required'], unique: true, trim: true, maxlength: 50 },
    slug: { type: String, required: true, unique: true, trim: true, maxlength: 64 },
    icon: { type: String, default: '🎨', maxlength: 32 },
    order: { type: Number, default: 0, min: -10000, max: 10000 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.models.Category || mongoose.model('Category', CategorySchema);
