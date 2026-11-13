// pages/api/analytics/summary.js
// ---------------------------------------------------------------------------
// Admin-only. Produces every number the Overview tab renders, using MongoDB
// aggregation so nothing is computed in the browser.
//
// Truth rules:
//   - orders + revenue come from the Order collection (the ledger), never from
//     events, so they always match the Orders tab
//   - traffic numbers come from AnalyticsEvent and start from deployment
//   - nothing is estimated, back-filled or extrapolated; missing days are zeros
//   - no customer-identifying data is returned (leads are aggregated here; the
//     records themselves are only in the admin Leads tab)
//   - test orders (explicit admin flag) never count as orders or revenue
//   - consented, anonymous and old-method numbers are reported separately; a
//     rate is only given when numerator and denominator are the same population
//     (docs/analytics-privacy-plan.md section 7)
// ---------------------------------------------------------------------------

import connectDB from '../../../lib/mongodb';
import AnalyticsEvent, { CONTACT_EVENT_TYPES, VIEW_EVENT_TYPES } from '../../../models/AnalyticsEvent';
import AnalyticsDailyCount from '../../../models/AnalyticsDailyCount';
import Order from '../../../models/Order';
import Lead from '../../../models/Lead';
import Product from '../../../models/Product';
import Category from '../../../models/Category';
import { verifyAdmin } from '../../../lib/authMiddleware';
import { resolveRange } from '../../../lib/analytics';
import { slugify } from '../../../lib/slug';
import { effectiveSource, leadsBySource, rate, summariseLeads } from '../../../lib/leadMetrics';
import { paymentsFor } from '../../../lib/leadServer';

// The day the consent banner went live: from here until the privacy-first
// change, visitors without consent were counted once per event.
const CONSENT_BANNER_LAUNCH = new Date('2026-10-26T00:00:00+05:30');
const SOURCE_FILTERS = ['ai', 'search', 'social', 'direct', 'other'];

const TZ = process.env.ANALYTICS_TZ || 'Asia/Kolkata';
const TZ_OFFSET_MINUTES = Number(process.env.ANALYTICS_TZ_OFFSET_MINUTES ?? 330); // IST

const CONFIRMED_STATUSES = ['paid', 'processing', 'shipped', 'delivered'];

// ---------------------------------------------------------------------------
// Date helpers (store-local day boundaries)
// ---------------------------------------------------------------------------

function startOfLocalDay(date) {
  const shifted = new Date(date.getTime() + TZ_OFFSET_MINUTES * 60000);
  shifted.setUTCHours(0, 0, 0, 0);
  return new Date(shifted.getTime() - TZ_OFFSET_MINUTES * 60000);
}

function localDayKey(date) {
  const shifted = new Date(date.getTime() + TZ_OFFSET_MINUTES * 60000);
  return shifted.toISOString().slice(0, 10);
}

function buildDayKeys(days) {
  const today = startOfLocalDay(new Date());
  const keys = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    keys.push(localDayKey(new Date(today.getTime() - i * 86400000)));
  }
  return keys;
}

const dayExpr = { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: TZ } };
const hourExpr = { $dateToString: { format: '%Y-%m-%dT%H', date: '$createdAt', timezone: TZ } };

// 24-hour view: the last 24 whole-or-current store-local hours, keyed like
// "2026-10-30T14".
function startOfLocalHour(date) {
  const shifted = new Date(date.getTime() + TZ_OFFSET_MINUTES * 60000);
  shifted.setUTCMinutes(0, 0, 0);
  return new Date(shifted.getTime() - TZ_OFFSET_MINUTES * 60000);
}

function localHourKey(date) {
  const shifted = new Date(date.getTime() + TZ_OFFSET_MINUTES * 60000);
  return shifted.toISOString().slice(0, 13);
}

function buildHourKeys() {
  const thisHour = startOfLocalHour(new Date());
  const keys = [];
  for (let i = 23; i >= 0; i -= 1) keys.push(localHourKey(new Date(thisHour.getTime() - i * 3600000)));
  return keys;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  const auth = verifyAdmin(req);
  if (!auth.valid || auth.user?.role !== 'admin') {
    return res.status(401).json({ success: false, message: auth.error || 'Unauthorized' });
  }

  try {
    await connectDB();

    const days = resolveRange(req.query.range);
    const hourly = days === 1;
    const bucketExpr = hourly ? hourExpr : dayExpr;
    const dayKeys = hourly ? buildHourKeys() : buildDayKeys(days);
    const start = hourly
      ? new Date(startOfLocalHour(new Date()).getTime() - 23 * 3600000)
      : startOfLocalDay(new Date(Date.now() - (days - 1) * 86400000));
    // Optional filters. Source applies to consented events only (anonymous
    // counts have no source); country and product apply to events, anonymous
    // counts and leads. Orders are the ledger and are never filtered by them.
    const sourceFilter = SOURCE_FILTERS.includes(req.query.source) ? req.query.source : null;
    const countryRaw = String(req.query.country || '').toUpperCase();
    const countryFilter = /^[A-Z]{2}$/.test(countryRaw) ? countryRaw : null;
    const productFilter = /^[a-z0-9-]{1,120}$/.test(String(req.query.product || '')) ? req.query.product : null;

    const eventWindow = {
      createdAt: { $gte: start },
      ...(sourceFilter ? { sourceGroup: sourceFilter } : {}),
      ...(countryFilter ? { country: countryFilter } : {}),
      ...(productFilter ? { productSlug: productFilter } : {}),
    };
    const orderWindow = { createdAt: { $gte: start }, isTest: { $ne: true } };

    // Anonymous daily counters hold whole IST days only, so the 24-hour view
    // cannot use them (reported as "not available hourly", never guessed).
    const aggregateUsable = !hourly && !sourceFilter;
    const aggregateWindow = {
      day: { $gte: localDayKey(start) },
      ...(countryFilter ? { country: countryFilter } : {}),
      ...(productFilter ? { productSlug: productFilter } : {}),
    };

    const leadWindow = { enquiryAt: { $gte: start } };
    if (countryFilter) leadWindow['attribution.country'] = countryFilter;
    if (productFilter) leadWindow.productSlug = productFilter;

    const [
      eventTotals,
      visitorCount,
      reachByType,
      dailyRaw,
      sourceRaw,
      deviceRaw,
      productViewRaw,
      productCartRaw,
      collectionRaw,
      orderTotals,
      productOrderRaw,
      statusRaw,
      deliveryRaw,
      revenueBySourceRaw,
      firstEvent,
      categories,
      distinctCategories,
      contactRaw,
      intentRaw,
      locationRaw,
      consentedRaw,
      legacyRaw,
      aggregateRaw,
      firstConsented,
      leadsRaw,
      testOrderRaw,
      websiteMoneyRaw,
      clicksByCtaRaw,
    ] = await Promise.all([
      // ---- 1. Raw event counters -------------------------------------------
      AnalyticsEvent.aggregate([
        { $match: eventWindow },
        {
          $group: {
            _id: null,
            pageViews: { $sum: { $cond: [{ $in: ['$type', VIEW_EVENT_TYPES] }, 1, 0] } },
            productViews: { $sum: { $cond: [{ $eq: ['$type', 'product_view'] }, 1, 0] } },
            collectionViews: { $sum: { $cond: [{ $eq: ['$type', 'collection_view'] }, 1, 0] } },
            addToCarts: { $sum: { $cond: [{ $eq: ['$type', 'add_to_cart'] }, 1, 0] } },
            checkoutsStarted: { $sum: { $cond: [{ $eq: ['$type', 'checkout_started'] }, 1, 0] } },
            sessions: { $addToSet: '$sessionId' },
          },
        },
        { $project: { _id: 0, pageViews: 1, productViews: 1, collectionViews: 1, addToCarts: 1, checkoutsStarted: 1, sessions: { $size: '$sessions' } } },
      ]),

      // ---- 2. Unique visitors ----------------------------------------------
      AnalyticsEvent.aggregate([
        { $match: eventWindow },
        { $group: { _id: '$visitorId' } },
        { $count: 'total' },
      ]),

      // ---- 3. Distinct visitors per event type (funnel) --------------------
      AnalyticsEvent.aggregate([
        { $match: eventWindow },
        { $group: { _id: { type: '$type', visitor: '$visitorId' } } },
        { $group: { _id: '$_id.type', visitors: { $sum: 1 } } },
      ]),

      // ---- 4. Daily visitors + views --------------------------------------
      AnalyticsEvent.aggregate([
        { $match: { ...eventWindow, type: { $in: VIEW_EVENT_TYPES } } },
        { $group: { _id: { day: bucketExpr, visitor: '$visitorId' }, views: { $sum: 1 } } },
        { $group: { _id: '$_id.day', visitors: { $sum: 1 }, views: { $sum: '$views' } } },
        { $sort: { _id: 1 } },
      ]),

      // ---- 5. Traffic sources (measured in sessions) -----------------------
      AnalyticsEvent.aggregate([
        { $match: eventWindow },
        { $group: { _id: { group: '$sourceGroup', source: '$source', session: '$sessionId' } } },
        {
          $group: {
            _id: { group: '$_id.group', source: '$_id.source' },
            sessions: { $sum: 1 },
          },
        },
        { $sort: { sessions: -1 } },
      ]),

      // ---- 6. Device split (sessions) --------------------------------------
      AnalyticsEvent.aggregate([
        { $match: eventWindow },
        { $group: { _id: { device: '$device', session: '$sessionId' } } },
        { $group: { _id: '$_id.device', sessions: { $sum: 1 } } },
      ]),

      // ---- 7. Product views + joined product details -----------------------
      AnalyticsEvent.aggregate([
        { $match: { ...eventWindow, type: 'product_view', productSlug: { $ne: null } } },
        {
          $group: {
            _id: '$productSlug',
            views: { $sum: 1 },
            visitors: { $addToSet: '$visitorId' },
          },
        },
        { $project: { views: 1, visitors: { $size: '$visitors' } } },
        { $sort: { views: -1 } },
        { $limit: 40 },
        {
          $lookup: {
            from: Product.collection.name,
            localField: '_id',
            foreignField: 'slug',
            as: 'product',
          },
        },
        { $unwind: { path: '$product', preserveNullAndEmptyArrays: true } },
        {
          $project: {
            views: 1,
            visitors: 1,
            'product._id': 1,
            'product.name': 1,
            'product.image': 1,
            'product.images': 1,
            'product.category': 1,
            'product.slug': 1,
          },
        },
      ]),

      // ---- 8. Add-to-cart per product --------------------------------------
      AnalyticsEvent.aggregate([
        { $match: { ...eventWindow, type: 'add_to_cart' } },
        {
          $group: {
            _id: { $ifNull: ['$productId', '$productSlug'] },
            slug: { $first: '$productSlug' },
            name: { $first: '$productName' },
            count: { $sum: 1 },
          },
        },
      ]),

      // ---- 9. Collection views ---------------------------------------------
      AnalyticsEvent.aggregate([
        { $match: { ...eventWindow, type: 'collection_view', categorySlug: { $ne: null } } },
        {
          $group: {
            _id: '$categorySlug',
            views: { $sum: 1 },
            visitors: { $addToSet: '$visitorId' },
          },
        },
        { $project: { views: 1, visitors: { $size: '$visitors' } } },
        { $sort: { views: -1 } },
        { $limit: 12 },
      ]),

      // ---- 10. Orders + revenue (from the ledger) ---------------------------
      Order.aggregate([
        { $match: { ...orderWindow, status: { $in: CONFIRMED_STATUSES } } },
        {
          $group: {
            _id: null,
            orders: { $sum: 1 },
            revenue: { $sum: '$amount' },
            cod: { $sum: { $cond: [{ $eq: ['$paymentMethod', 'cod'] }, 1, 0] } },
            online: { $sum: { $cond: [{ $ne: ['$paymentMethod', 'cod'] }, 1, 0] } },
          },
        },
      ]),

      // ---- 11. Units + orders per product ----------------------------------
      Order.aggregate([
        { $match: { ...orderWindow, status: { $in: CONFIRMED_STATUSES } } },
        { $unwind: '$items' },
        {
          $group: {
            _id: '$items.productId',
            units: { $sum: '$items.quantity' },
            orders: { $addToSet: '$orderId' },
            name: { $first: '$items.name' },
            revenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } },
          },
        },
        { $project: { units: 1, name: 1, revenue: 1, orders: { $size: '$orders' } } },
      ]),

      // ---- 12. Fulfilment status mix ---------------------------------------
      Order.aggregate([
        { $match: orderWindow },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),

      // ---- 13. Paid -> delivered turnaround --------------------------------
      Order.aggregate([
        {
          $match: {
            ...orderWindow,
            status: 'delivered',
            paidAt: { $ne: null },
          },
        },
        {
          $project: {
            days: {
              $divide: [{ $subtract: ['$updatedAt', '$paidAt'] }, 86400000],
            },
          },
        },
        { $match: { days: { $gte: 0, $lte: 365 } } },
        { $group: { _id: null, avgDays: { $avg: '$days' }, sample: { $sum: 1 } } },
      ]),

      // ---- 14. Revenue attributed to a traffic source ----------------------
      AnalyticsEvent.aggregate([
        { $match: { createdAt: { $gte: start }, type: 'order_completed' } },
        {
          $group: {
            _id: '$sourceGroup',
            orders: { $sum: 1 },
            revenue: { $sum: '$value' },
          },
        },
      ]),

      // ---- 15. When did collection actually begin? -------------------------
      AnalyticsEvent.findOne({}).sort({ createdAt: 1 }).select('createdAt').lean(),

      Category.find({}).select('name icon').lean(),
      Product.distinct('category', { active: true }),

      // ---- 16. Contact taps (WhatsApp / Instagram / call) ------------------
      // One pass, several breakdowns. "people" = distinct anonymous visitors,
      // which is the number to compare against WhatsApp chats received.
      AnalyticsEvent.aggregate([
        { $match: { ...eventWindow, type: { $in: CONTACT_EVENT_TYPES } } },
        {
          $facet: {
            byType: [
              {
                $group: {
                  _id: '$type',
                  taps: { $sum: 1 },
                  visitors: { $addToSet: '$visitorId' },
                },
              },
              { $project: { taps: 1, people: { $size: '$visitors' } } },
            ],
            whatsappByPlacement: [
              { $match: { type: 'whatsapp_click' } },
              { $group: { _id: { $ifNull: ['$cta', 'other'] }, visitors: { $addToSet: '$visitorId' } } },
              { $project: { people: { $size: '$visitors' } } },
              { $sort: { people: -1 } },
              { $limit: 8 },
            ],
            whatsappByProduct: [
              { $match: { type: 'whatsapp_click', productSlug: { $ne: null } } },
              { $group: { _id: '$productSlug', visitors: { $addToSet: '$visitorId' } } },
              { $project: { people: { $size: '$visitors' } } },
              { $sort: { people: -1 } },
              { $limit: 8 },
              {
                $lookup: {
                  from: Product.collection.name,
                  localField: '_id',
                  foreignField: 'slug',
                  as: 'product',
                },
              },
              { $project: { people: 1, name: { $arrayElemAt: ['$product.name', 0] } } },
            ],
            whatsappBySource: [
              { $match: { type: 'whatsapp_click' } },
              {
                $group: {
                  _id: { group: '$sourceGroup', source: '$source' },
                  visitors: { $addToSet: '$visitorId' },
                },
              },
              { $project: { people: { $size: '$visitors' } } },
              { $sort: { people: -1 } },
              { $limit: 8 },
            ],
            daily: [
              { $match: { type: 'whatsapp_click' } },
              { $group: { _id: { day: bucketExpr, visitor: '$visitorId' } } },
              { $group: { _id: '$_id.day', people: { $sum: 1 } } },
            ],
          },
        },
      ]),

      // ---- 17. Buying intent: who browsed, who reached out or added to cart -
      AnalyticsEvent.aggregate([
        {
          $match: {
            ...eventWindow,
            type: { $in: ['product_view', 'collection_view', 'add_to_cart', ...CONTACT_EVENT_TYPES] },
          },
        },
        {
          $group: {
            _id: '$visitorId',
            browsed: { $max: { $cond: [{ $in: ['$type', ['product_view', 'collection_view']] }, 1, 0] } },
            intent: { $max: { $cond: [{ $in: ['$type', ['add_to_cart', ...CONTACT_EVENT_TYPES]] }, 1, 0] } },
          },
        },
        { $group: { _id: null, browsed: { $sum: '$browsed' }, intent: { $sum: '$intent' } } },
      ]),

      // ---- 18. Where visitors are (distinct visitors per place) -------------
      // Country is recorded for every event; region and city from Oct 2026.
      AnalyticsEvent.aggregate([
        { $match: eventWindow },
        {
          $facet: {
            countries: [
              { $match: { country: { $ne: null } } },
              { $group: { _id: { country: '$country', visitor: '$visitorId' } } },
              { $group: { _id: '$_id.country', visitors: { $sum: 1 } } },
              { $sort: { visitors: -1 } },
              { $limit: 25 },
            ],
            regions: [
              { $match: { region: { $ne: null } } },
              { $group: { _id: { country: '$country', region: '$region', visitor: '$visitorId' } } },
              { $group: { _id: { country: '$_id.country', region: '$_id.region' }, visitors: { $sum: 1 } } },
              { $sort: { visitors: -1 } },
              { $limit: 25 },
            ],
            cities: [
              { $match: { city: { $ne: null } } },
              { $group: { _id: { country: '$country', region: '$region', city: '$city', visitor: '$visitorId' } } },
              {
                $group: {
                  _id: { country: '$_id.country', region: '$_id.region', city: '$_id.city' },
                  visitors: { $sum: 1 },
                },
              },
              { $sort: { visitors: -1 } },
              { $limit: 25 },
            ],
            unknown: [
              { $match: { country: null } },
              { $group: { _id: '$visitorId' } },
              { $count: 'visitors' },
            ],
          },
        },
      ]),

      // ---- 19. Consented measurement (new method) -------------------------
      AnalyticsEvent.aggregate([
        { $match: { ...eventWindow, consented: true } },
        {
          $group: {
            _id: null,
            browsers: { $addToSet: '$visitorId' },
            sessions: { $addToSet: '$sessionId' },
            views: { $sum: { $cond: [{ $in: ['$type', VIEW_EVENT_TYPES] }, 1, 0] } },
            whatsappTaps: { $sum: { $cond: [{ $eq: ['$type', 'whatsapp_click'] }, 1, 0] } },
            clickers: { $addToSet: { $cond: [{ $eq: ['$type', 'whatsapp_click'] }, '$visitorId', '$$REMOVE'] } },
            refCodes: { $sum: { $cond: [{ $ifNull: ['$refCode', false] }, 1, 0] } },
          },
        },
        {
          $project: {
            _id: 0, views: 1, whatsappTaps: 1, refCodes: 1,
            browsers: { $size: '$browsers' }, sessions: { $size: '$sessions' }, clickers: { $size: '$clickers' },
          },
        },
      ]),

      // ---- 20. Old-method rows (before the privacy-first change) -----------
      AnalyticsEvent.aggregate([
        { $match: { ...eventWindow, consented: { $exists: false } } },
        {
          $group: {
            _id: null,
            visitors: { $addToSet: '$visitorId' },
            views: { $sum: { $cond: [{ $in: ['$type', VIEW_EVENT_TYPES] }, 1, 0] } },
            whatsappTaps: { $sum: { $cond: [{ $eq: ['$type', 'whatsapp_click'] }, 1, 0] } },
          },
        },
        { $project: { _id: 0, views: 1, whatsappTaps: 1, visitors: { $size: '$visitors' } } },
      ]),

      // ---- 21. Anonymous counters (visitors without analytics consent) ------
      aggregateUsable
        ? AnalyticsDailyCount.aggregate([
          { $match: aggregateWindow },
          {
            $facet: {
              byMetric: [{ $group: { _id: '$metric', count: { $sum: '$count' } } }],
              daily: [
                { $match: { metric: { $in: [...VIEW_EVENT_TYPES, 'whatsapp_click'] } } },
                {
                  $group: {
                    _id: '$day',
                    views: { $sum: { $cond: [{ $in: ['$metric', VIEW_EVENT_TYPES] }, '$count', 0] } },
                    whatsapp: { $sum: { $cond: [{ $eq: ['$metric', 'whatsapp_click'] }, '$count', 0] } },
                  },
                },
              ],
              whatsappByCta: [
                { $match: { metric: 'whatsapp_click' } },
                { $group: { _id: { $ifNull: ['$cta', 'unlabelled'] }, taps: { $sum: '$count' } } },
              ],
              whatsappByPath: [
                { $match: { metric: 'whatsapp_click' } },
                { $group: { _id: '$path', taps: { $sum: '$count' } } },
              ],
            },
          },
        ])
        : Promise.resolve([{}]),

      AnalyticsEvent.findOne({ consented: true }).sort({ createdAt: 1 }).select('createdAt').lean(),

      // ---- 22. Leads (WhatsApp CRM), cohort = enquired in the range ---------
      Lead.find(leadWindow)
        .select('customer status statusHistory quotedAmount orderValue enquiryAt convertedAt refCode attribution productSlug')
        .lean(),

      // ---- 23. Test orders (shown separately, never counted) ----------------
      Order.aggregate([
        { $match: { createdAt: { $gte: start }, isTest: true } },
        { $group: { _id: null, count: { $sum: 1 }, value: { $sum: '$amount' }, ids: { $push: '$orderId' } } },
      ]),

      // ---- 24. Website money: received and refunded ------------------------
      Order.aggregate([
        { $match: orderWindow },
        {
          $group: {
            _id: null,
            received: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$amount', 0] } },
            refunded: {
              $sum: {
                $cond: [
                  { $or: [{ $eq: ['$paymentStatus', 'refunded'] }, { $eq: ['$status', 'refunded'] }] },
                  '$amount',
                  0,
                ],
              },
            },
          },
        },
      ]),

      // ---- 25. WhatsApp taps by button (all event rows) --------------------
      AnalyticsEvent.aggregate([
        { $match: { ...eventWindow, type: 'whatsapp_click' } },
        {
          $group: {
            _id: { $ifNull: ['$cta', 'unlabelled'] },
            taps: { $sum: 1 },
            visitors: { $addToSet: { $cond: [{ $eq: ['$consented', true] }, '$visitorId', '$$REMOVE'] } },
          },
        },
        { $project: { taps: 1, people: { $size: '$visitors' } } },
      ]),
    ]);

    // -----------------------------------------------------------------------
    // Shape the response
    // -----------------------------------------------------------------------
    const totals = eventTotals[0] || {
      pageViews: 0,
      productViews: 0,
      collectionViews: 0,
      addToCarts: 0,
      checkoutsStarted: 0,
      sessions: 0,
    };
    const visitors = visitorCount[0]?.total || 0;

    const reach = reachByType.reduce((acc, row) => {
      acc[row._id] = row.visitors;
      return acc;
    }, {});

    const orders = orderTotals[0]?.orders || 0;
    const revenue = Math.round(orderTotals[0]?.revenue || 0);

    // Daily series, zero-filled across the whole window. Views include the
    // anonymous counters; "visitors" are browsers with an analytics id only.
    const aggregate = aggregateRaw?.[0] || {};
    const anonDaily = new Map((aggregate.daily || []).map((row) => [row._id, row]));
    const dailyMap = new Map(dailyRaw.map((row) => [row._id, row]));
    const daily = dayKeys.map((key) => ({
      date: key,
      visitors: dailyMap.get(key)?.visitors || 0,
      views: (dailyMap.get(key)?.views || 0) + (anonDaily.get(key)?.views || 0),
      anonymousViews: anonDaily.get(key)?.views || 0,
    }));

    // Sources
    const groupTotals = { ai: 0, search: 0, social: 0, direct: 0, other: 0 };
    const byGroup = { ai: [], search: [], social: [], direct: [], other: [] };
    for (const row of sourceRaw) {
      const group = row._id.group || 'other';
      if (!byGroup[group]) continue;
      groupTotals[group] += row.sessions;
      byGroup[group].push({ name: row._id.source || 'Other', sessions: row.sessions });
    }
    for (const key of Object.keys(byGroup)) {
      byGroup[key].sort((a, b) => b.sessions - a.sessions);
    }

    // Devices
    const devices = { mobile: 0, tablet: 0, desktop: 0 };
    for (const row of deviceRaw) {
      if (row._id in devices) devices[row._id] = row.sessions;
    }

    // Top products: views (by slug) + cart adds (by id or slug) + orders (by id)
    const cartBySlug = new Map();
    const cartById = new Map();
    for (const row of productCartRaw) {
      if (row.slug) cartBySlug.set(row.slug, (cartBySlug.get(row.slug) || 0) + row.count);
      if (row._id) cartById.set(String(row._id), (cartById.get(String(row._id)) || 0) + row.count);
    }

    const orderById = new Map(
      productOrderRaw.map((row) => [String(row._id), row])
    );

    const topProducts = productViewRaw.map((row) => {
      const product = row.product || null;
      const productId = product?._id ? String(product._id) : null;
      const orderStats = productId ? orderById.get(productId) : null;

      return {
        slug: row._id,
        productId,
        name: product?.name || row._id,
        image: product?.images?.[0] || product?.image || null,
        category: product?.category || null,
        views: row.views,
        visitors: row.visitors,
        addToCart:
          (productId ? cartById.get(productId) || 0 : 0) || cartBySlug.get(row._id) || 0,
        orders: orderStats?.orders || 0,
        units: orderStats?.units || 0,
        revenue: Math.round(orderStats?.revenue || 0),
        missing: !product,
      };
    });
    topProducts.sort((a, b) => b.views - a.views);

    // Top collections: map slug back to a display name
    // Price-based collections are pages, not categories, so name them here.
    const nameBySlug = new Map([
      ['gifts-under-800', 'Gifts under ₹800'],
      ['gifts-under-500', 'Gifts under ₹500 (old link)'],
    ]);
    for (const name of distinctCategories || []) nameBySlug.set(slugify(name), name);
    for (const cat of categories || []) {
      if (cat?.name) nameBySlug.set(slugify(cat.name), cat.name);
    }
    const iconByName = new Map((categories || []).map((c) => [c.name, c.icon || '']));

    const topCollections = collectionRaw.map((row) => {
      const name = nameBySlug.get(row._id) || row._id;
      return {
        slug: row._id,
        name,
        icon: iconByName.get(name) || '',
        views: row.views,
        visitors: row.visitors,
      };
    });

    // Fulfilment
    const statusCounts = statusRaw.reduce((acc, row) => {
      acc[row._id] = row.count;
      return acc;
    }, {});

    const fulfilment = {
      handmade: statusCounts.paid || 0,          // paid, being made
      readyToShip: statusCounts.processing || 0,
      inTransit: statusCounts.shipped || 0,
      delivered: statusCounts.delivered || 0,
      cancelled: statusCounts.cancelled || 0,
      pending: (statusCounts.pending || 0) + (statusCounts.created || 0),
      avgDeliveryDays: deliveryRaw[0]?.avgDays ? Number(deliveryRaw[0].avgDays.toFixed(1)) : null,
      deliverySample: deliveryRaw[0]?.sample || 0,
    };

    const revenueBySource = revenueBySourceRaw.reduce((acc, row) => {
      acc[row._id || 'other'] = { orders: row.orders, revenue: Math.round(row.revenue || 0) };
      return acc;
    }, {});

    // Enquiries (off-site). Taps are what the site can see; the chat itself
    // happens inside WhatsApp, so treat "people" as an upper bound on chats.
    const contact = contactRaw?.[0] || {};
    const contactByType = (contact.byType || []).reduce((acc, row) => {
      acc[row._id] = { taps: row.taps, people: row.people };
      return acc;
    }, {});
    const emptyContact = { taps: 0, people: 0 };
    const whatsapp = contactByType.whatsapp_click || emptyContact;
    const instagram = contactByType.instagram_click || emptyContact;
    const calls = contactByType.call_click || emptyContact;

    const intent = intentRaw?.[0] || { browsed: 0, intent: 0 };
    const enquiryDaily = new Map((contact.daily || []).map((row) => [row._id, row.people]));

    const enquiries = {
      whatsapp,
      instagram,
      calls,
      browsedVisitors: intent.browsed || 0,
      intentVisitors: intent.intent || 0,
      intentRate: visitors > 0 ? Number((((intent.intent || 0) / visitors) * 100).toFixed(2)) : 0,
      whatsappRate: visitors > 0 ? Number(((whatsapp.people / visitors) * 100).toFixed(2)) : 0,
      byPlacement: (contact.whatsappByPlacement || []).map((row) => ({
        name: row._id,
        people: row.people,
      })),
      byProduct: (contact.whatsappByProduct || []).map((row) => ({
        slug: row._id,
        name: row.name || row._id,
        people: row.people,
      })),
      bySource: (contact.whatsappBySource || []).map((row) => ({
        group: row._id?.group || 'other',
        name: row._id?.source || 'Other',
        people: row.people,
      })),
    };

    // ---- Measurement: consented / anonymous / old method -------------------
    const consented = consentedRaw?.[0] || { browsers: 0, sessions: 0, views: 0, whatsappTaps: 0, clickers: 0, refCodes: 0 };
    const legacy = legacyRaw?.[0] || { visitors: 0, views: 0, whatsappTaps: 0 };
    const anonByMetric = Object.fromEntries((aggregate.byMetric || []).map((row) => [row._id, row.count]));
    const anonViews = (anonByMetric.page_view || 0) + (anonByMetric.product_view || 0) + (anonByMetric.collection_view || 0);
    const anonWhatsapp = anonByMetric.whatsapp_click || 0;

    const v2Since = firstConsented?.createdAt ? new Date(firstConsented.createdAt) : null;
    const rangeEnd = new Date();
    const legacyInRange = !v2Since || start < v2Since;
    const overstatedInRange = start < (v2Since || rangeEnd) && rangeEnd > CONSENT_BANNER_LAUNCH;

    const measurement = {
      newMethodSince: v2Since ? v2Since.toISOString() : null,
      consentBannerLaunch: CONSENT_BANNER_LAUNCH.toISOString(),
      legacyInRange,
      overstatedInRange,
      anonymousAvailable: aggregateUsable,
      anonymousUnavailableReason: aggregateUsable ? null : hourly
        ? 'Visitors who declined analytics are counted per day only, so they are not in the 24-hour view.'
        : 'Visitors who declined analytics have no source, so they are left out when filtering by source.',
      filters: { source: sourceFilter, country: countryFilter, product: productFilter },
      ordersFiltered: false,
    };

    // ---- WhatsApp: taps → people → conversations → orders → money -----------
    const leadPayments = await paymentsFor(leadsRaw.map((lead) => lead._id));
    const leadsInScope = sourceFilter
      ? leadsRaw.filter((lead) => effectiveSource(lead).group === sourceFilter)
      : leadsRaw;
    const leadSummary = summariseLeads(leadsInScope, leadPayments);
    const lastTouchRows = new Map();
    for (const lead of leadsInScope) {
      const touch = lead.attribution?.lastTouch || { group: 'unknown', name: 'Unknown' };
      const key = `${touch.group}|${touch.name}`;
      if (!lastTouchRows.has(key)) lastTouchRows.set(key, { group: touch.group, name: touch.name, leads: [] });
      lastTouchRows.get(key).leads.push(lead);
    }

    const ctaMap = new Map();
    for (const row of clicksByCtaRaw) ctaMap.set(row._id, { cta: row._id, taps: row.taps, people: row.people, anonymousTaps: 0, leads: 0, converted: 0 });
    for (const row of aggregate.whatsappByCta || []) {
      const entry = ctaMap.get(row._id) || { cta: row._id, taps: 0, people: 0, anonymousTaps: 0, leads: 0, converted: 0 };
      entry.anonymousTaps += row.taps;
      ctaMap.set(row._id, entry);
    }
    const pageLeads = new Map();
    for (const lead of leadsInScope) {
      const cta = lead.attribution?.cta;
      if (cta) {
        const entry = ctaMap.get(cta) || { cta, taps: 0, people: 0, anonymousTaps: 0, leads: 0, converted: 0 };
        entry.leads += 1;
        if (lead.status === 'converted') entry.converted += 1;
        ctaMap.set(cta, entry);
      }
      const page = lead.attribution?.pagePath;
      if (page) {
        const entry = pageLeads.get(page) || { path: page, leads: 0, converted: 0 };
        entry.leads += 1;
        if (lead.status === 'converted') entry.converted += 1;
        pageLeads.set(page, entry);
      }
    }

    const whatsappTapsTotal = (whatsapp.taps || 0) + anonWhatsapp;
    const whatsappSection = {
      taps: whatsappTapsTotal,
      tapsConsented: consented.whatsappTaps,
      tapsAnonymous: anonWhatsapp,
      tapsOldMethod: legacy.whatsappTaps,
      uniqueConsentedClickers: consented.clickers,
      tapsWithReference: consented.refCodes,
      leads: leadSummary,
      funnel: [
        {
          key: 'page_views', label: 'Website page views', value: totals.pageViews + anonViews,
          definition: 'All recorded page views (consented events + anonymous daily counts).',
          source: 'AnalyticsEvent + AnalyticsDailyCount', basis: 'View date (IST)', consentDependent: false,
          completeness: aggregateUsable ? 'Complete except ad-blocked browsers and bots' : 'Partial: visitors who declined analytics left out',
        },
        {
          key: 'whatsapp_taps', label: 'WhatsApp button taps', value: whatsappTapsTotal,
          definition: 'Taps on a link to the studio WhatsApp, from every visitor. A tap is not a message.',
          source: 'AnalyticsEvent + AnalyticsDailyCount', basis: 'Tap date (IST)', consentDependent: false,
          completeness: aggregateUsable ? 'Complete for taps' : 'Partial: visitors who declined analytics left out',
        },
        {
          key: 'unique_clickers', label: 'Consented browsers that tapped', value: consented.clickers,
          definition: 'Distinct analytics ids (accepted analytics) with at least one tap. Not verified people.',
          source: 'AnalyticsEvent (consented)', basis: 'Tap date (IST)', consentDependent: true,
          completeness: 'Partial: only visitors who accepted analytics',
        },
        {
          key: 'leads', label: 'Conversations (leads registered)', value: leadSummary.leads,
          definition: 'Enquiries entered in the Leads tab. Only as complete as manual entry.',
          source: 'Lead', basis: 'Enquiry date', consentDependent: false, completeness: 'Manual',
        },
        {
          key: 'qualified', label: 'Qualified', value: leadSummary.qualified,
          definition: 'Leads that reached Qualified or a later stage.', source: 'Lead.statusHistory',
          basis: 'Enquiry date', consentDependent: false, completeness: 'Manual',
        },
        {
          key: 'quoted', label: 'Quotation sent', value: leadSummary.quoted,
          definition: 'Leads that reached Quotation sent or later, or have a quoted amount.', source: 'Lead',
          basis: 'Enquiry date', consentDependent: false, completeness: 'Manual',
        },
        {
          key: 'converted', label: 'Converted (order confirmed)', value: leadSummary.converted,
          definition: 'Leads whose current status is Converted. Not the same as paid.', source: 'Lead',
          basis: 'Enquiry date', consentDependent: false, completeness: 'Manual',
        },
      ],
      money: {
        quoted: leadSummary.quotedValue,
        booked: leadSummary.bookedValue,
        received: leadSummary.received,
        outstanding: leadSummary.outstanding,
      },
      byButton: [...ctaMap.values()].sort((a, b) => (b.taps + b.anonymousTaps) - (a.taps + a.anonymousTaps)).slice(0, 15),
      byPageLeads: [...pageLeads.values()].sort((a, b) => b.leads - a.leads).slice(0, 10),
      byFirstTouch: leadsBySource(leadsInScope, leadPayments),
      byLastTouch: [...lastTouchRows.values()].map(({ group, name, leads: rows }) => {
        const summary = summariseLeads(rows, leadPayments);
        return { group, name, leads: summary.leads, converted: summary.converted, conversionRate: summary.rates.converted, bookedValue: summary.bookedValue };
      }).sort((a, b) => b.leads - a.leads),
      rates: {
        // Same population on both sides, or null.
        consentedTapRate: rate(consented.clickers, consented.browsers),
        leadToOrder: leadSummary.rates.converted,
        qualifiedToOrder: leadSummary.rates.qualifiedToConverted,
        lost: leadSummary.rates.lost,
        // Taps and conversations are different populations; shown as a ratio
        // of counts with that caveat, never as a conversion rate.
        conversationsPerHundredTaps: whatsappTapsTotal ? Math.round((leadSummary.leads / whatsappTapsTotal) * 1000) / 10 : null,
      },
    };

    const testOrders = testOrderRaw?.[0] || { count: 0, value: 0 };
    const websiteMoney = websiteMoneyRaw?.[0] || { received: 0, refunded: 0 };
    const money = {
      website: {
        orders,
        booked: revenue,
        received: Math.round(websiteMoney.received || 0),
        refunded: Math.round(websiteMoney.refunded || 0),
      },
      whatsapp: {
        orders: leadSummary.converted,
        booked: leadSummary.bookedValue,
        received: leadSummary.received,
        outstanding: leadSummary.outstanding,
      },
      testOrders: { count: testOrders.count || 0, value: Math.round(testOrders.value || 0) },
    };

    // Orders include buyers who declined analytics while "visitors" do not, so
    // orders ÷ visitors is not a valid rate. Reported as not measured.
    const conversionRate = null;

    const location = locationRaw?.[0] || {};
    const locations = {
      countries: (location.countries || []).map((row) => ({ country: row._id, visitors: row.visitors })),
      regions: (location.regions || []).map((row) => ({
        country: row._id?.country || null,
        region: row._id?.region,
        visitors: row.visitors,
      })),
      cities: (location.cities || []).map((row) => ({
        country: row._id?.country || null,
        region: row._id?.region || null,
        city: row._id?.city,
        visitors: row.visitors,
      })),
      unknownVisitors: location.unknown?.[0]?.visitors || 0,
    };

    return res.status(200).json({
      success: true,
      data: {
        range: { days, start: start.toISOString(), timezone: TZ, granularity: hourly ? 'hour' : 'day' },
        collectingSince: firstEvent?.createdAt ? new Date(firstEvent.createdAt).toISOString() : null,
        hasTrafficData: totals.pageViews > 0 || visitors > 0,

        kpis: {
          visitors,
          sessions: totals.sessions,
          pageViews: totals.pageViews + anonViews,
          productViews: totals.productViews,
          collectionViews: totals.collectionViews,
          addToCarts: totals.addToCarts,
          checkoutsStarted: totals.checkoutsStarted,
          orders,
          revenue,
          conversionRate,
          conversionRateNote: 'Not measured: orders include buyers who declined analytics, visitors do not.',
          averageOrderValue: orders > 0 ? Math.round(revenue / orders) : 0,
          consentedBrowsers: consented.browsers,
          consentedSessions: consented.sessions,
          consentedPageViews: consented.views,
          anonymousPageViews: anonViews,
          oldMethodVisitors: legacy.visitors,
          oldMethodPageViews: legacy.views,
          codOrders: orderTotals[0]?.cod || 0,
          onlineOrders: orderTotals[0]?.online || 0,
        },

        funnel: [
          { key: 'visitors', label: 'Visitors', value: visitors },
          { key: 'product_view', label: 'Product views', value: reach.product_view || 0 },
          { key: 'add_to_cart', label: 'Add to cart', value: reach.add_to_cart || 0 },
          { key: 'checkout_started', label: 'Checkout', value: reach.checkout_started || 0 },
          { key: 'orders', label: 'Orders', value: orders },
        ],

        // Second path: most custom orders are agreed and paid on WhatsApp.
        enquiryFunnel: [
          { key: 'visitors', label: 'Visitors', value: visitors },
          { key: 'browsed', label: 'Browsed products or collections', value: intent.browsed || 0 },
          { key: 'whatsapp_click', label: 'Tapped WhatsApp', value: whatsapp.people },
        ],
        enquiries,

        daily: daily.map((row) => ({
          ...row,
          whatsapp: enquiryDaily.get(row.date) || 0,
          whatsappTaps: anonDaily.get(row.date)?.whatsapp || 0,
        })),
        measurement,
        whatsapp: whatsappSection,
        money,
        sources: { totals: groupTotals, byGroup },
        devices,
        locations,
        topProducts: topProducts.slice(0, 8),
        topCollections,
        fulfilment,
        revenueBySource,
      },
    });
  } catch (error) {
    console.error('[analytics/summary]', error);
    return res.status(500).json({ success: false, message: 'Failed to build analytics summary' });
  }
}