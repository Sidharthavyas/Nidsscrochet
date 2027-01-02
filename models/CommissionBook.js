import mongoose from 'mongoose';

/**
 * models/CommissionBook.js — one document holding the monthly limit for custom
 * commissions and the bookings that fill it. No customer details: only the
 * piece, its month and its number. Rules are in lib/commissionPlaces.js.
 */
const BookingSchema = new mongoose.Schema({
  month: { type: String, required: true },
  year: { type: Number, required: true },
  number: { type: Number, required: true },
  piece: { type: String, required: true, maxlength: 80 },
  at: { type: Date, default: Date.now },
});

const CommissionBookSchema = new mongoose.Schema(
  {
    _id: { type: String, default: 'main' },
    active: { type: Boolean, default: false },
    limit: { type: Number, default: 15, min: 1, max: 99 },
    // Last time the owner changed or confirmed the numbers.
    checkedAt: { type: Date, default: null },
    bookings: { type: [BookingSchema], default: [] },
  },
  // Two tabs saving at once must not both take the last place.
  { optimisticConcurrency: true }
);

export default mongoose.models.CommissionBook || mongoose.model('CommissionBook', CommissionBookSchema);
