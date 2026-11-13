// pages/api/admin/leads/index.js
// Admin-only. GET: list leads with filters + the funnel/money summary for the
// filtered set. POST: register a new enquiry (finds or creates the customer by
// phone number; a reference code pulls attribution from the website tap).

import mongoose from 'mongoose';
import connectDB from '../../../../lib/mongodb';
import Lead, { Customer } from '../../../../models/Lead';
import { audit } from '../../../../models/AuditLog';
import { withAdmin } from '../../../../lib/adminRoute';
import {
  LEAD_STATUSES, leadMoney, leadsBySource, normalisePhone, summariseLeads,
} from '../../../../lib/leadMetrics';
import {
  cleanAmount, cleanCountry, cleanDate, cleanSource, cleanText, lookupRefCode,
  normaliseRefCode, paymentsFor, runRetentionSweep, SOURCE_GROUPS,
} from '../../../../lib/leadServer';

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function istDayStart(day) {
  return new Date(`${day}T00:00:00+05:30`);
}

async function list(req, res) {
  await runRetentionSweep();

  const q = req.query;
  const match = {};
  if (LEAD_STATUSES.includes(q.status)) match.status = q.status;
  if (q.followUp === 'due') match.followUpAt = { $ne: null, $lte: new Date() };
  if (/^\d{4}-\d{2}-\d{2}$/.test(q.from || '')) match.enquiryAt = { ...(match.enquiryAt || {}), $gte: istDayStart(q.from) };
  if (/^\d{4}-\d{2}-\d{2}$/.test(q.to || '')) {
    match.enquiryAt = { ...(match.enquiryAt || {}), $lt: new Date(istDayStart(q.to).getTime() + 86400000) };
  }
  if (/^[A-Za-z]{2}$/.test(q.country || '')) match['attribution.country'] = q.country.toUpperCase();
  if (typeof q.product === 'string' && q.product.length <= 120 && q.product) match.productSlug = q.product;
  if (SOURCE_GROUPS.includes(q.source)) {
    // Effective source: manual correction, else first touch, else unknown.
    match.$or = q.source === 'unknown'
      ? [{ 'attribution.manualSource': { $exists: false }, 'attribution.firstTouch': { $exists: false } },
        { 'attribution.manualSource': { $exists: false }, 'attribution.firstTouch.group': 'unknown' },
        { 'attribution.manualSource.group': 'unknown' }]
      : [{ 'attribution.manualSource.group': q.source },
        { 'attribution.manualSource': { $exists: false }, 'attribution.firstTouch.group': q.source }];
  }

  const search = typeof q.q === 'string' ? q.q.trim().slice(0, 60) : '';
  if (search) {
    const digits = search.replace(/\D/g, '');
    const customerMatch = digits.length >= 4
      ? { phone: { $regex: escapeRegex(digits) } }
      : { name: { $regex: escapeRegex(search), $options: 'i' } };
    const ids = await Customer.find(customerMatch).select('_id').limit(200).lean();
    const or = [{ customer: { $in: ids.map((c) => c._id) } }];
    const code = normaliseRefCode(search);
    if (code) or.push({ refCode: code });
    match.$and = [...(match.$and || []), { $or: or }];
  }

  const page = Math.max(1, parseInt(q.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(q.limit, 10) || 25));

  // Summary covers every lead matching the filters, not just this page.
  const all = await Lead.find(match)
    .select('customer status statusHistory quotedAmount orderValue enquiryAt convertedAt refCode attribution')
    .lean();
  const payments = await paymentsFor(all.map((lead) => lead._id));

  const rows = await Lead.find(match)
    .sort({ enquiryAt: -1, _id: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .populate('customer', 'name phone country erasedAt')
    .lean();

  return res.status(200).json({
    success: true,
    data: {
      leads: rows.map((lead) => ({ ...lead, money: leadMoney(lead.orderValue, payments.get(String(lead._id)) || []) })),
      total: all.length,
      page,
      pages: Math.max(1, Math.ceil(all.length / limit)),
      summary: summariseLeads(all, payments),
      bySource: leadsBySource(all, payments),
    },
  });
}

async function create(req, res, actor) {
  const body = req.body || {};
  const phone = normalisePhone(body.phone);
  const name = cleanText(body.name, 120);
  if (!name) return res.status(400).json({ success: false, message: 'Customer name is required.' });
  if (!phone) {
    return res.status(400).json({
      success: false,
      message: 'Enter a valid phone number. Numbers outside India need the country code, e.g. +1 415 555 0100.',
    });
  }

  const enquiryAt = cleanDate(body.enquiryAt) ?? new Date();
  const quotedAmount = cleanAmount(body.quotedAmount);
  const orderValue = cleanAmount(body.orderValue);
  const country = cleanCountry(body.country);
  const manualSource = cleanSource(body.manualSource);
  const followUpAt = cleanDate(body.followUpAt, { allowFuture: true });
  const refCode = normaliseRefCode(body.refCode);
  const status = LEAD_STATUSES.includes(body.status) ? body.status : 'new';
  if ([enquiryAt, quotedAmount, orderValue, country, manualSource, followUpAt, refCode].includes(undefined)) {
    return res.status(400).json({ success: false, message: 'Check the dates, amounts, country code, source and reference code.' });
  }

  let attribution = { method: 'unknown' };
  let productSlug = cleanText(body.productSlug, 120) || null;
  if (refCode) {
    const found = await lookupRefCode(refCode);
    if (!found) {
      return res.status(422).json({
        success: false,
        message: `Reference ${refCode} was not found in the last 30 days. Check it, or save the lead without it.`,
      });
    }
    if (found.linked) return res.status(409).json({ success: false, message: `Reference ${refCode} is already linked to another lead.` });
    attribution = found.attribution;
    productSlug = productSlug || found.productSlug;
  }
  if (manualSource) {
    attribution = { ...attribution, method: refCode ? 'ref_code' : 'manual', manualSource };
  }
  if (country && !attribution.country) attribution.country = country;

  // One customer per phone number; an existing customer's details are not
  // overwritten silently (edit them in the customer panel).
  let customer = await Customer.findOne({ phone });
  const isNewCustomer = !customer;
  if (!customer) customer = await Customer.create({ name, phone, country: country || null });

  const now = new Date();
  const lead = await Lead.create({
    customer: customer._id,
    enquiryAt,
    description: cleanText(body.description, 500),
    productSlug,
    ...(refCode ? { refCode } : {}),
    attribution,
    status,
    statusHistory: [{ status, at: now }],
    quotedAmount,
    orderValue,
    convertedAt: status === 'converted' ? now : null,
    followUpAt,
    notes: cleanText(body.notes, 2000),
  });

  if (isNewCustomer) await audit(actor, 'customer.create', 'customer', customer._id, ['name', 'phone', 'country']);
  await audit(actor, 'lead.create', 'lead', lead._id, ['status', ...(refCode ? ['refCode'] : [])]);

  return res.status(201).json({
    success: true,
    data: { leadId: lead._id, customerId: customer._id, existingCustomer: !isNewCustomer },
  });
}

export default withAdmin(['GET', 'POST'], async (req, res, { actor }) => {
  await connectDB();
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ success: false, message: 'Database unavailable' });
  }
  return req.method === 'GET' ? list(req, res) : create(req, res, actor);
});
