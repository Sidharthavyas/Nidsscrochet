// lib/leadServer.js
// ---------------------------------------------------------------------------
// Server-side helpers for the Leads CRM API routes: input cleaning, reference
// code lookup (website tap → lead attribution) and the retention sweep.
// Pure maths lives in lib/leadMetrics.js.
// ---------------------------------------------------------------------------

import AnalyticsEvent from '../models/AnalyticsEvent';
import Lead, { Customer, Payment } from '../models/Lead';
import { sanitizeText } from './security';
import { isRefCode, extractRefCode } from './attribution';

export const SOURCE_GROUPS = ['ai', 'search', 'social', 'direct', 'other', 'unknown'];
export const REF_CODE_WINDOW_DAYS = 30;
export const UNCONVERTED_RETENTION_DAYS = 365;

export function cleanText(value, max) {
  return sanitizeText(String(value ?? '')).trim().slice(0, max);
}

export function cleanAmount(value) {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(String(value).replace(/[^\d.]/g, ''));
  if (!Number.isFinite(number) || number < 0 || number > 10_000_000) return undefined; // invalid
  return Math.round(number * 100) / 100;
}

/** "2026-11-13" (IST date) or an ISO string → Date; undefined when invalid; null when empty. */
export function cleanDate(value, { allowFuture = false } = {}) {
  if (value === null || value === undefined || value === '') return null;
  const raw = String(value);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(`${raw}T12:00:00+05:30`) : new Date(raw);
  if (Number.isNaN(date.getTime())) return undefined;
  if (date.getFullYear() < 2020 || date.getFullYear() > 2100) return undefined;
  if (!allowFuture && date.getTime() > Date.now() + 86400000) return undefined;
  return date;
}

export function cleanSource(input) {
  if (!input || typeof input !== 'object') return null;
  const group = String(input.group || '');
  const name = cleanText(input.name, 60);
  if (!SOURCE_GROUPS.includes(group) || !name) return undefined;
  return { group, name };
}

export function cleanCountry(value) {
  const code = String(value || '').trim().toUpperCase();
  if (!code) return null;
  return /^[A-Z]{2}$/.test(code) ? code : undefined;
}

export function normaliseRefCode(value) {
  if (!value) return null;
  const code = extractRefCode(value);
  return code && isRefCode(code) ? code : undefined;
}

/**
 * Website WhatsApp tap for a reference code (consented visitors only, last 30
 * days). Returns attribution fields — never the analytics id.
 */
export async function lookupRefCode(code) {
  const since = new Date(Date.now() - REF_CODE_WINDOW_DAYS * 86400000);
  const event = await AnalyticsEvent.findOne({ refCode: code, type: 'whatsapp_click', createdAt: { $gte: since } })
    .select('createdAt path cta productSlug productName sourceGroup source firstSourceGroup firstSource country')
    .lean();
  if (!event) return null;
  const linked = await Lead.exists({ refCode: code });
  return {
    linked: Boolean(linked),
    productSlug: event.productSlug || null,
    productName: event.productName || null,
    attribution: {
      method: 'ref_code',
      firstTouch: event.firstSourceGroup
        ? { group: event.firstSourceGroup, name: event.firstSource || 'Unknown' }
        : { group: 'unknown', name: 'Unknown' },
      lastTouch: { group: event.sourceGroup || 'unknown', name: event.source || 'Unknown' },
      pagePath: event.path || null,
      cta: event.cta || null,
      country: event.country || null,
      clickedAt: event.createdAt,
    },
  };
}

/**
 * Retention: enquiries that never converted are erased 12 months after their
 * last update (contact details and free text removed; the anonymous funnel
 * numbers survive). Customers left with no live leads and no payments are
 * erased too. Runs at most once an hour per server instance.
 */
let lastSweep = 0;
export async function runRetentionSweep({ force = false } = {}) {
  if (!force && Date.now() - lastSweep < 3600000) return { skipped: true };
  lastSweep = Date.now();

  const cutoff = new Date(Date.now() - UNCONVERTED_RETENTION_DAYS * 86400000);
  const stale = await Lead.find({ status: { $ne: 'converted' }, erasedAt: null, updatedAt: { $lt: cutoff } })
    .select('_id customer')
    .lean();
  if (!stale.length) return { erasedLeads: 0, erasedCustomers: 0 };

  const leadIds = stale.map((lead) => lead._id);
  const paid = new Set((await Payment.distinct('lead', { lead: { $in: leadIds } })).map(String));
  const erasable = leadIds.filter((id) => !paid.has(String(id)));

  await Lead.updateMany(
    { _id: { $in: erasable } },
    { $set: { notes: '', description: '', lostReason: '', erasedAt: new Date() } },
    { timestamps: false }
  );

  let erasedCustomers = 0;
  const customerIds = [...new Set(stale.map((lead) => String(lead.customer)))];
  for (const customerId of customerIds) {
    const live = await Lead.exists({ customer: customerId, erasedAt: null });
    if (live) continue;
    const leadsOfCustomer = await Lead.find({ customer: customerId }).select('_id').lean();
    const hasPayments = await Payment.exists({ lead: { $in: leadsOfCustomer.map((l) => l._id) } });
    if (hasPayments) continue;
    const result = await Customer.updateOne(
      { _id: customerId, erasedAt: null },
      { $set: { name: 'Erased customer', notes: '', country: null, erasedAt: new Date() }, $unset: { phone: 1 } }
    );
    erasedCustomers += result.modifiedCount || 0;
  }

  return { erasedLeads: erasable.length, erasedCustomers };
}

/** Payments grouped by lead id, for lib/leadMetrics.js. */
export async function paymentsFor(leadIds) {
  const payments = await Payment.find({ lead: { $in: leadIds } })
    .select('lead kind amount receivedAt method reference')
    .sort({ receivedAt: 1 })
    .lean();
  const map = new Map();
  for (const payment of payments) {
    const key = String(payment.lead);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(payment);
  }
  return map;
}
