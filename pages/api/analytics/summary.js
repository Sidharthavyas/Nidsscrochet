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
//   - no customer-identifying data is returned
// ---------------------------------------------------------------------------

import connectDB from '../../../lib/mongodb';
import AnalyticsEvent, { CONTACT_EVENT_TYPES, VIEW_EVENT_TYPES } from '../../../models/AnalyticsEvent';
import Order from '../../../models/Order';
import Product from '../../../models/Product';
import Category from '../../../models/Category';
import { verifyAdmin } from '../../../lib/authMiddleware';
import { resolveRange } from '../../../lib/analytics';
import { slugify } from '../../../lib/slug';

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
    const eventWindow = { createdAt: { $gte: start } };
    const orderWindow = { createdAt: { $gte: start } };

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
        { $match: { ...eventWindow, type: 'order_completed' } },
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

    // Daily series, zero-filled across the whole window
    const dailyMap = new Map(dailyRaw.map((row) => [row._id, row]));
    const daily = dayKeys.map((key) => ({
      date: key,
      visitors: dailyMap.get(key)?.visitors || 0,
      views: dailyMap.get(key)?.views || 0,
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

    const conversionRate = visitors > 0 ? Number(((orders / visitors) * 100).toFixed(2)) : 0;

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
          pageViews: totals.pageViews,
          productViews: totals.productViews,
          collectionViews: totals.collectionViews,
          addToCarts: totals.addToCarts,
          checkoutsStarted: totals.checkoutsStarted,
          orders,
          revenue,
          conversionRate,
          averageOrderValue: orders > 0 ? Math.round(revenue / orders) : 0,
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

        daily: daily.map((row) => ({ ...row, whatsapp: enquiryDaily.get(row.date) || 0 })),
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