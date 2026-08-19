import mongoose from 'mongoose';

const CouponSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true, maxlength: 64 },
    discountType: { type: String, enum: ['percentage', 'fixed'], required: true },
    discountValue: { type: Number, required: true, min: 0 },
    minOrderValue: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true },
    usageCount: { type: Number, default: 0, min: 0 },
    maxUses: { type: Number, default: null, min: 1 },
    validUntil: { type: Date, default: null },
  },
  { timestamps: true }
);

CouponSchema.pre('validate', function validatePercentage(next) {
  if (this.discountType === 'percentage' && this.discountValue > 100) {
    this.invalidate('discountValue', 'Percentage discount cannot exceed 100');
  }
  next();
});

export default mongoose.models.Coupon || mongoose.model('Coupon', CouponSchema);
