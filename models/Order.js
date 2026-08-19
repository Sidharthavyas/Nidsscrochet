import mongoose from 'mongoose';

const OrderItemSchema = new mongoose.Schema({
  productId: { type: String, required: true, maxlength: 64 },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  price: { type: Number, required: true, min: 0, max: 10_000_000 },
  quantity: { type: Number, required: true, min: 1, max: 20 },
  image: { type: String, default: '', maxlength: 2048 },
  shipping_charges: { type: Number, default: null, min: 0, max: 1_000_000 },
}, { _id: false });

const OrderSchema = new mongoose.Schema({
  orderId: { type: String, required: true, unique: true, index: true, maxlength: 100 },
  paymentId: { type: String, default: null, maxlength: 100 },
  signature: { type: String, default: null, maxlength: 256 },
  amount: { type: Number, required: true, min: 0, max: 10_000_000 },
  currency: { type: String, default: 'INR', uppercase: true, maxlength: 3 },
  status: {
    type: String,
    enum: ['pending', 'created', 'paid', 'failed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'],
    default: 'pending',
    index: true,
  },
  paymentMethod: { type: String, enum: ['online', 'cod'], default: 'online' },
  paymentStatus: {
    type: String,
    enum: ['pending', 'authorized', 'paid', 'cod_due', 'failed', 'refund_pending', 'refunded'],
    default: 'pending',
    index: true,
  },
  paymentVerified: { type: Boolean, default: false },
  paidAt: { type: Date, default: null },
  expiresAt: { type: Date, default: null, index: true },
  shippingCharges: { type: Number, default: 0, min: 0, max: 1_000_000 },
  couponCode: { type: String, default: null, uppercase: true, trim: true, maxlength: 64 },
  couponId: { type: String, default: null, maxlength: 64 },
  discountAmount: { type: Number, default: 0, min: 0, max: 10_000_000 },
  couponRedemptionKey: { type: String, maxlength: 64 },
  checkoutTokenHash: { type: String, select: false, maxlength: 64 },
  inventoryCommitted: { type: Boolean, default: false },
  couponCommitted: { type: Boolean, default: false },
  inventoryRestockedAt: { type: Date, default: null },
  couponReleasedAt: { type: Date, default: null },
  accessTokenHash: { type: String, select: false, maxlength: 64 },
  refundId: { type: String, default: null, maxlength: 100 },
  refundStatus: { type: String, enum: ['pending', 'processed', 'failed', null], default: null },
  refundedAt: { type: Date, default: null },
  failureReason: { type: String, default: null, maxlength: 200 },
  confirmationEmailSentAt: { type: Date, default: null },
  confirmationEmailClaimedAt: { type: Date, default: null },
  items: {
    type: [OrderItemSchema],
    validate: { validator: (items) => Array.isArray(items) && items.length > 0 && items.length <= 30, message: 'Order must contain 1 to 30 items' },
  },
  isGuest: { type: Boolean, default: true, index: true },
  customer: {
    clerkUserId: { type: String, index: true, maxlength: 128 },
    name: { type: String, required: true, trim: true, maxlength: 200 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 320, index: true },
    phone: { type: String, required: true, trim: true, maxlength: 30, index: true },
    address: { type: String, default: '', trim: true, maxlength: 1000 },
    addressLine1: { type: String, default: '', trim: true, maxlength: 500 },
    city: { type: String, default: '', trim: true, maxlength: 100 },
    state: { type: String, default: '', trim: true, maxlength: 100 },
    pincode: { type: String, default: '', trim: true, maxlength: 10 },
    notes: { type: String, default: '', trim: true, maxlength: 500 },
  },
  processedWebhookEvents: { type: [{ type: String, maxlength: 200 }], default: [] },
}, { timestamps: true });

OrderSchema.index({ couponRedemptionKey: 1 }, { unique: true, sparse: true });
OrderSchema.index({ checkoutTokenHash: 1 }, { unique: true, sparse: true });
OrderSchema.index(
  { paymentId: 1 },
  { unique: true, partialFilterExpression: { paymentId: { $type: 'string' } } }
);
OrderSchema.index(
  { refundId: 1 },
  { unique: true, partialFilterExpression: { refundId: { $type: 'string' } } }
);
OrderSchema.index({ 'customer.clerkUserId': 1, createdAt: -1 });
OrderSchema.index({ 'customer.email': 1, orderId: 1 });
OrderSchema.index({ status: 1, expiresAt: 1 });
OrderSchema.index({ paymentMethod: 1, status: 1, createdAt: -1 });

export default mongoose.models.Order || mongoose.model('Order', OrderSchema);
