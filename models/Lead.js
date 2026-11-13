import mongoose from 'mongoose';
import { LEAD_STATUSES, PAYMENT_KINDS, PAYMENT_METHODS } from '../lib/leadMetrics';

/**
 * models/Lead.js — WhatsApp (and other) enquiries for the admin Leads CRM.
 * ---------------------------------------------------------------------------
 * Three separate records, so a repeat customer is one Customer with many
 * Leads and Orders:
 *   Customer  a person or business, keyed by E.164 phone number
 *   Lead      one enquiry / sales opportunity
 *   Payment   money actually recorded against a lead (advance, payment, refund)
 *
 * Collected at the lead stage: name, phone, enquiry, prices, notes. Never
 * addresses, ID documents or chat transcripts. Admin-only (verifyAdmin).
 * Retention: unconverted leads are erased 12 months after their last update;
 * customers with payments keep amounts for tax/accounting retention, with
 * contact details erasable on request. See docs/analytics-privacy-plan.md §4.
 */

const SourceSchema = new mongoose.Schema(
  {
    group: { type: String, enum: ['ai', 'search', 'social', 'direct', 'other', 'unknown'], required: true },
    name: { type: String, trim: true, maxlength: 60, required: true },
  },
  { _id: false }
);

const CustomerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    phone: { type: String, trim: true, maxlength: 16 }, // E.164; removed on erasure
    country: { type: String, default: null, uppercase: true, maxlength: 2 },
    notes: { type: String, default: '', trim: true, maxlength: 1000 },
    erasedAt: { type: Date, default: null },
  },
  { timestamps: true }
);
CustomerSchema.index({ phone: 1 }, { unique: true, partialFilterExpression: { phone: { $type: 'string' } } });

const LeadSchema = new mongoose.Schema(
  {
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    enquiryAt: { type: Date, required: true, index: true },
    description: { type: String, default: '', trim: true, maxlength: 500 },
    productSlug: { type: String, default: null, trim: true, maxlength: 120 },
    refCode: { type: String, default: undefined, maxlength: 12 },
    attribution: {
      // ref_code: matched to a website WhatsApp tap; manual: admin set the
      // source; unknown: no reliable information (never guessed).
      method: { type: String, enum: ['ref_code', 'manual', 'unknown'], default: 'unknown' },
      firstTouch: { type: SourceSchema, default: undefined },
      lastTouch: { type: SourceSchema, default: undefined },
      manualSource: { type: SourceSchema, default: undefined },
      pagePath: { type: String, default: null, maxlength: 300 },
      cta: { type: String, default: null, maxlength: 40 },
      country: { type: String, default: null, maxlength: 2 },
      clickedAt: { type: Date, default: null },
    },
    status: { type: String, enum: LEAD_STATUSES, default: 'new', index: true },
    statusHistory: {
      type: [{ status: { type: String, enum: LEAD_STATUSES }, at: Date, _id: false }],
      default: [],
    },
    quotedAmount: { type: Number, default: null, min: 0, max: 10_000_000 },
    orderValue: { type: Number, default: null, min: 0, max: 10_000_000 },
    convertedAt: { type: Date, default: null },
    followUpAt: { type: Date, default: null, index: true },
    linkedOrderId: { type: String, default: undefined, maxlength: 100 },
    lostReason: { type: String, default: '', trim: true, maxlength: 200 },
    notes: { type: String, default: '', trim: true, maxlength: 2000 },
    erasedAt: { type: Date, default: null },
  },
  { timestamps: true }
);
LeadSchema.index({ refCode: 1 }, { unique: true, partialFilterExpression: { refCode: { $type: 'string' } } });
// One website order can be linked to one lead only — no double-counted conversions.
LeadSchema.index({ linkedOrderId: 1 }, { unique: true, partialFilterExpression: { linkedOrderId: { $type: 'string' } } });
LeadSchema.index({ status: 1, updatedAt: 1 });

const PaymentSchema = new mongoose.Schema(
  {
    lead: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead', required: true, index: true },
    kind: { type: String, enum: PAYMENT_KINDS, required: true },
    amount: { type: Number, required: true, min: 0.01, max: 10_000_000 },
    receivedAt: { type: Date, required: true, index: true },
    method: { type: String, enum: PAYMENT_METHODS, default: 'upi' },
    reference: { type: String, default: '', trim: true, maxlength: 100 },
  },
  { timestamps: true }
);

export const Customer = mongoose.models.Customer || mongoose.model('Customer', CustomerSchema);
export const Payment = mongoose.models.LeadPayment || mongoose.model('LeadPayment', PaymentSchema);
const Lead = mongoose.models.Lead || mongoose.model('Lead', LeadSchema);
export default Lead;
