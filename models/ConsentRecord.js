import mongoose from 'mongoose';

/**
 * models/ConsentRecord.js
 * ---------------------------------------------------------------------------
 * Server-side proof of analytics consent decisions: which pseudonymous
 * analytics id accepted or withdrew, when, and under which banner/policy
 * wording. No IP, user agent or customer data. Kept 2 years after the decision.
 */

const ConsentRecordSchema = new mongoose.Schema(
  {
    analyticsId: { type: String, required: true, match: /^[a-f0-9]{32}$/, index: true },
    decision: { type: String, required: true, enum: ['granted', 'withdrawn'] },
    bannerVersion: { type: Number, required: true, min: 1, max: 1000 },
    policyVersion: { type: String, required: true, maxlength: 20 },
    at: { type: Date, required: true, default: Date.now },
  },
  { versionKey: false }
);

ConsentRecordSchema.index({ at: 1 }, { expireAfterSeconds: 2 * 365 * 86400 });

export default mongoose.models.ConsentRecord || mongoose.model('ConsentRecord', ConsentRecordSchema);
