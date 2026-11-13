// scripts/reconcile-analytics.mjs
// ---------------------------------------------------------------------------
// Read-only reconciliation: counts straight from the database for a date
// range, to compare with the admin Overview (same definitions as
// pages/api/analytics/summary.js). Prints aggregates only — no names, phones.
//
//   MONGODB_URI=... node scripts/reconcile-analytics.mjs 30
// ---------------------------------------------------------------------------

import mongoose from 'mongoose';

const days = Math.max(1, parseInt(process.argv[2], 10) || 30);
if (!process.env.MONGODB_URI) {
  console.error('Set MONGODB_URI first.');
  process.exit(1);
}

// Same start as the dashboard: midnight IST, (days - 1) days ago.
const ist = new Date(Date.now() + 330 * 60000);
ist.setUTCHours(0, 0, 0, 0);
const start = new Date(ist.getTime() - 330 * 60000 - (days - 1) * 86400000);
const startDay = new Date(start.getTime() + 330 * 60000).toISOString().slice(0, 10);

await mongoose.connect(process.env.MONGODB_URI);
const db = mongoose.connection.db;
const events = db.collection('analyticsevents');
const counts = db.collection('analyticsdailycounts');
const orders = db.collection('orders');
const leads = db.collection('leads');
const payments = db.collection('leadpayments');

const views = ['page_view', 'product_view', 'collection_view'];
const window = { createdAt: { $gte: start } };

const [consentedBrowsers, oldMethodVisitors, eventViews, anonViews, taps, anonTaps, clickers] = await Promise.all([
  events.distinct('visitorId', { ...window, consented: true }).then((r) => r.length),
  events.distinct('visitorId', { ...window, consented: { $exists: false } }).then((r) => r.length),
  events.countDocuments({ ...window, type: { $in: views } }),
  counts.aggregate([{ $match: { day: { $gte: startDay }, metric: { $in: views } } }, { $group: { _id: null, n: { $sum: '$count' } } }]).toArray(),
  events.countDocuments({ ...window, type: 'whatsapp_click' }),
  counts.aggregate([{ $match: { day: { $gte: startDay }, metric: 'whatsapp_click' } }, { $group: { _id: null, n: { $sum: '$count' } } }]).toArray(),
  events.distinct('visitorId', { ...window, type: 'whatsapp_click', consented: true }).then((r) => r.length),
]);

const confirmed = { createdAt: { $gte: start }, status: { $in: ['paid', 'processing', 'shipped', 'delivered'] } };
const [realOrders, testOrders] = await Promise.all([
  orders.aggregate([{ $match: { ...confirmed, isTest: { $ne: true } } }, { $group: { _id: null, n: { $sum: 1 }, value: { $sum: '$amount' } } }]).toArray(),
  orders.aggregate([{ $match: { createdAt: { $gte: start }, isTest: true } }, { $group: { _id: null, n: { $sum: 1 }, value: { $sum: '$amount' } } }]).toArray(),
]);

const leadRows = await leads.find({ enquiryAt: { $gte: start } }, { projection: { status: 1, orderValue: 1 } }).toArray();
const leadPayments = await payments.find({ lead: { $in: leadRows.map((l) => l._id) } }).toArray();
const received = leadPayments.reduce((sum, p) => sum + (p.kind === 'refund' ? -p.amount : p.amount), 0);
const converted = leadRows.filter((l) => l.status === 'converted');

console.table({
  range: `${days} days from ${start.toISOString()}`,
  consentedBrowsers,
  oldMethodVisitors,
  pageViewsAll: eventViews + (anonViews[0]?.n || 0),
  pageViewsAnonymous: anonViews[0]?.n || 0,
  whatsappTapsAll: taps + (anonTaps[0]?.n || 0),
  consentedClickers: clickers,
  websiteOrders: realOrders[0]?.n || 0,
  websiteBooked: realOrders[0]?.value || 0,
  testOrders: testOrders[0]?.n || 0,
  leads: leadRows.length,
  convertedLeads: converted.length,
  leadsBooked: converted.reduce((sum, l) => sum + (l.orderValue || 0), 0),
  leadsReceived: Math.round(received * 100) / 100,
});

await mongoose.disconnect();
