import mongoose from 'mongoose';

/**
 * models/CommissionBook.js — one document holding the monthly limit for custom
 * commissions and how many are booked each month. No order or customer details.
 * Rules are in lib/commissionPlaces.js.
 */
const CommissionBookSchema = new mongoose.Schema(
  {
    _id: { type: String, default: 'main' },
    active: { type: Boolean, default: false },
    limit: { type: Number, default: 15, min: 1, max: 99 },
    // Last time the owner saved the numbers.
    checkedAt: { type: Date, default: null },
    taken: { type: [{ _id: false, month: String, count: { type: Number, min: 0, max: 99 } }], default: [] },
  },
  // Two tabs saving at once must not overwrite each other.
  { optimisticConcurrency: true }
);

export default mongoose.models.CommissionBook || mongoose.model('CommissionBook', CommissionBookSchema);
