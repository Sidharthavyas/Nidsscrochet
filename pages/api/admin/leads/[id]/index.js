// pages/api/admin/leads/[id]/index.js
// Admin-only. GET one lead (with customer, payments and money), PATCH it, or
// DELETE it (with its payments). Status changes are kept in statusHistory so
// funnel stages reached are never lost; converting does not mark anything paid.

import mongoose from 'mongoose';
import connectDB from '../../../../../lib/mongodb';
import Lead, { Payment } from '../../../../../models/Lead';
import Order from '../../../../../models/Order';
import { audit } from '../../../../../models/AuditLog';
import { withAdmin } from '../../../../../lib/adminRoute';
import { LEAD_STATUSES, leadMoney } from '../../../../../lib/leadMetrics';
import {
  cleanAmount, cleanDate, cleanSource, cleanText, lookupRefCode, normaliseRefCode,
} from '../../../../../lib/leadServer';

async function load(id) {
  const lead = await Lead.findById(id).populate('customer', 'name phone country notes erasedAt').lean();
  if (!lead) return null;
  const payments = await Payment.find({ lead: lead._id }).sort({ receivedAt: 1 }).lean();
  const otherLeads = await Lead.countDocuments({ customer: lead.customer?._id, _id: { $ne: lead._id } });
  return { ...lead, payments, money: leadMoney(lead.orderValue, payments), otherLeads };
}

export default withAdmin(['GET', 'PATCH', 'DELETE'], async (req, res, { actor }) => {
  const { id } = req.query;
  if (!mongoose.isValidObjectId(id)) return res.status(404).json({ success: false, message: 'Lead not found' });
  await connectDB();

  if (req.method === 'GET') {
    const lead = await load(id);
    if (!lead) return res.status(404).json({ success: false, message: 'Lead not found' });
    return res.status(200).json({ success: true, data: lead });
  }

  const lead = await Lead.findById(id);
  if (!lead) return res.status(404).json({ success: false, message: 'Lead not found' });

  if (req.method === 'DELETE') {
    await Payment.deleteMany({ lead: lead._id });
    await lead.deleteOne();
    await audit(actor, 'lead.delete', 'lead', id);
    return res.status(200).json({ success: true });
  }

  // ---- PATCH -----------------------------------------------------------------
  const body = req.body || {};
  const changed = [];
  const bad = (message) => res.status(400).json({ success: false, message });

  const textFields = { description: 500, notes: 2000, lostReason: 200, productSlug: 120 };
  for (const [field, max] of Object.entries(textFields)) {
    if (field in body) {
      lead[field] = cleanText(body[field], max) || (field === 'productSlug' ? null : '');
      changed.push(field);
    }
  }

  for (const field of ['quotedAmount', 'orderValue']) {
    if (field in body) {
      const value = cleanAmount(body[field]);
      if (value === undefined) return bad(`${field === 'orderValue' ? 'Order value' : 'Quoted amount'} is not a valid amount.`);
      lead[field] = value;
      changed.push(field);
    }
  }

  if ('enquiryAt' in body) {
    const date = cleanDate(body.enquiryAt);
    if (!date) return bad('Enquiry date is not valid.');
    lead.enquiryAt = date;
    changed.push('enquiryAt');
  }
  if ('followUpAt' in body) {
    const date = cleanDate(body.followUpAt, { allowFuture: true });
    if (date === undefined) return bad('Follow-up date is not valid.');
    lead.followUpAt = date;
    changed.push('followUpAt');
  }

  if ('manualSource' in body) {
    const source = body.manualSource ? cleanSource(body.manualSource) : null;
    if (source === undefined) return bad('Source is not valid.');
    lead.attribution.manualSource = source || undefined;
    if (lead.attribution.method !== 'ref_code') lead.attribution.method = source ? 'manual' : 'unknown';
    changed.push('attribution.manualSource');
  }

  if ('refCode' in body && body.refCode) {
    if (lead.refCode) return bad('This lead already has a reference code.');
    const code = normaliseRefCode(body.refCode);
    if (!code) return bad('Reference code is not valid.');
    const found = await lookupRefCode(code);
    if (!found) return res.status(422).json({ success: false, message: `Reference ${code} was not found in the last 30 days.` });
    if (found.linked) return res.status(409).json({ success: false, message: `Reference ${code} is already linked to another lead.` });
    lead.refCode = code;
    lead.attribution = { ...found.attribution, manualSource: lead.attribution?.manualSource };
    if (!lead.productSlug) lead.productSlug = found.productSlug;
    changed.push('refCode', 'attribution');
  }

  if ('linkedOrderId' in body) {
    const orderId = cleanText(body.linkedOrderId, 100);
    if (orderId) {
      const order = await Order.findOne({ orderId }).select('orderId isTest').lean();
      if (!order) return bad('No website order with that ID.');
      if (order.isTest) return bad('That order is marked as a test order.');
      lead.linkedOrderId = orderId;
    } else {
      lead.linkedOrderId = undefined;
    }
    changed.push('linkedOrderId');
  }

  if ('status' in body) {
    if (!LEAD_STATUSES.includes(body.status)) return bad('Status is not valid.');
    if (body.status !== lead.status) {
      lead.status = body.status;
      lead.statusHistory.push({ status: body.status, at: new Date() });
      // convertedAt follows the current status, so "converted" numbers and
      // time-to-convert stay honest if a conversion is undone.
      if (body.status === 'converted') lead.convertedAt = lead.convertedAt || new Date();
      else lead.convertedAt = null;
      changed.push('status');
    }
  }

  await lead.save();
  if (changed.length) await audit(actor, 'lead.update', 'lead', id, changed);
  return res.status(200).json({ success: true, data: await load(id) });
});
