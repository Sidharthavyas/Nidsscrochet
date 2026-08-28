import connectDB from '../../../lib/mongodb';
import Order from '../../../models/Order';
import { verifyAdmin } from '../../../lib/authMiddleware';
import { enforceRateLimit } from '../../../lib/rateLimit';
import { isValidURL } from '../../../lib/security';
import {
  buildTrackingUrl,
  courierApiAvailability,
  CourierUnavailableError,
  fetchCourierTracking,
} from '../../../lib/courier';
import {
  COURIERS,
  COURIER_VALUES,
  canTransition,
  fulfillmentFromShipmentStatus,
  fulfillmentRank,
  legacyStatusFor,
  resolveFulfillmentStatus,
  SHIPMENT_STATUSES,
} from '../../../lib/orderStatus';

const MAX_TRACKING_EVENTS = 40;
const TRACKING_NUMBER_RE = /^[A-Za-z0-9][A-Za-z0-9._\-/]{2,63}$/;

function parseDate(value) {
  if (value === null || value === undefined || value === '') return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined; // undefined = invalid input
  const year = date.getUTCFullYear();
  if (year < 2020 || year > 2100) return undefined;
  return date;
}

/**
 * Advance the handmade journey to match a courier state — forward only.
 * A courier scan can never walk a customer's order backwards, and it can never
 * cancel an order. Returns the fields to $set, or an empty object.
 */
function progressFromShipment(order, shipmentStatus) {
  const target = fulfillmentFromShipmentStatus(shipmentStatus);
  if (!target) return {};

  const current = resolveFulfillmentStatus(order);
  if (current === 'CANCELLED' || current === 'PENDING') return {};
  if (fulfillmentRank(target) <= fulfillmentRank(current)) return {};
  if (!canTransition(current, target)) {
    // Skipped stages (e.g. CONFIRMED straight to SHIPPED) are legitimate here
    // because the courier is the source of truth once a parcel is in transit.
    if (fulfillmentRank(target) < fulfillmentRank('SHIPPED')) return {};
  }

  const update = { fulfillmentStatus: target, status: legacyStatusFor(target, order) };
  if (order.paymentMethod === 'cod' && target === 'DELIVERED') {
    update.paymentStatus = 'paid';
    update.paidAt = order.paidAt || new Date();
  }
  return update;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const auth = verifyAdmin(req);
  if (!auth.valid) return res.status(401).json({ success: false, message: auth.error || 'Unauthorized' });

  // Which couriers this deployment can actually sync. Credentials themselves
  // never leave the server — only a boolean per courier does.
  if (req.method === 'GET') {
    const availability = courierApiAvailability();
    return res.status(200).json({
      success: true,
      data: {
        couriers: COURIERS.map((courier) => ({ ...courier, apiEnabled: Boolean(availability[courier.value]) })),
      },
    });
  }

  try {
    await connectDB();

    /* ------------------------------ Save by hand ------------------------------ */
    if (req.method === 'PUT') {
      const body = req.body || {};
      const orderId = String(body.orderId || '').trim();
      if (!orderId) return res.status(400).json({ success: false, message: 'orderId is required' });

      const order = await Order.findById(orderId);
      if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

      const courier = String(body.courier || '').trim();
      if (courier && !COURIER_VALUES.includes(courier)) {
        return res.status(400).json({ success: false, message: 'Unknown courier' });
      }

      const trackingNumber = String(body.trackingNumber || '').trim().slice(0, 64);
      if (trackingNumber && !TRACKING_NUMBER_RE.test(trackingNumber)) {
        return res.status(400).json({ success: false, message: 'That tracking number does not look valid.' });
      }

      let trackingUrl = String(body.trackingUrl || '').trim().slice(0, 2048);
      if (trackingUrl && !isValidURL(trackingUrl)) {
        return res.status(400).json({ success: false, message: 'Tracking URL must be a full http(s) address.' });
      }
      // Fall back to the courier's own tracking page when one is publicly
      // documented. Never invented — unsupported couriers stay blank.
      if (!trackingUrl && courier && trackingNumber) {
        trackingUrl = buildTrackingUrl(courier, trackingNumber);
      }

      const shipmentStatus = String(body.shipmentStatus || '').trim() || 'not_shipped';
      if (!SHIPMENT_STATUSES.includes(shipmentStatus)) {
        return res.status(400).json({ success: false, message: 'Invalid shipment status' });
      }

      const estimatedDeliveryDate = parseDate(body.estimatedDeliveryDate);
      if (estimatedDeliveryDate === undefined) {
        return res.status(400).json({ success: false, message: 'Estimated delivery date is not a valid date.' });
      }

      order.shipment = order.shipment || {};
      order.shipment.courier = courier || null;
      order.shipment.courierName = String(body.courierName || '').trim().slice(0, 80);
      order.shipment.trackingNumber = trackingNumber;
      order.shipment.trackingUrl = trackingUrl;
      order.shipment.shipmentStatus = shipmentStatus;
      order.shipment.estimatedDeliveryDate = estimatedDeliveryDate;
      if (shipmentStatus !== 'not_shipped' && !order.shipment.shippedAt) {
        order.shipment.shippedAt = new Date();
      }
      if (shipmentStatus === 'delivered' && !order.shipment.deliveredAt) {
        order.shipment.deliveredAt = new Date();
      }

      const progress = progressFromShipment(order, shipmentStatus);
      Object.entries(progress).forEach(([key, value]) => { order[key] = value; });

      await order.save();
      return res.status(200).json({ success: true, data: order.toObject(), message: 'Shipment details saved.' });
    }

    /* ------------------------------ Sync a courier ---------------------------- */
    if (req.method === 'POST') {
      const allowed = await enforceRateLimit(req, res, {
        keyPrefix: 'admin_shipment_sync',
        points: 40,
        duration: 60,
        key: auth.user?.username || 'admin',
        message: 'Too many tracking syncs. Wait a moment and try again.',
      });
      if (!allowed) return;

      const orderId = String(req.body?.orderId || '').trim();
      if (!orderId) return res.status(400).json({ success: false, message: 'orderId is required' });

      const order = await Order.findById(orderId);
      if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

      const courier = order.shipment?.courier;
      const trackingNumber = order.shipment?.trackingNumber;
      if (!courier || !trackingNumber) {
        return res.status(409).json({ success: false, message: 'Save a courier and tracking number first.' });
      }

      let tracking;
      try {
        tracking = await fetchCourierTracking({ courier, trackingNumber });
      } catch (error) {
        if (error instanceof CourierUnavailableError) {
          // The manual workflow stays fully usable — this is not a page failure.
          return res.status(error.status || 409).json({ success: false, message: error.message });
        }
        console.error('[orders/shipment] Courier sync failed:', error?.message || error);
        return res.status(502).json({ success: false, message: 'Could not reach the courier. Try again shortly.' });
      }

      order.shipment.lastTrackingSync = new Date();

      if (tracking.shipmentStatus) order.shipment.shipmentStatus = tracking.shipmentStatus;
      // Only write dates the courier actually returned. No ETA stays no ETA.
      if (tracking.estimatedDeliveryDate) order.shipment.estimatedDeliveryDate = tracking.estimatedDeliveryDate;
      if (tracking.shippedAt && !order.shipment.shippedAt) order.shipment.shippedAt = tracking.shippedAt;
      if (tracking.deliveredAt && !order.shipment.deliveredAt) order.shipment.deliveredAt = tracking.deliveredAt;
      if (Array.isArray(tracking.events) && tracking.events.length) {
        order.shipment.trackingEvents = tracking.events.slice(0, MAX_TRACKING_EVENTS);
      }

      const progress = progressFromShipment(order, order.shipment.shipmentStatus);
      Object.entries(progress).forEach(([key, value]) => { order[key] = value; });

      await order.save();
      return res.status(200).json({ success: true, data: order.toObject(), message: 'Tracking synced.' });
    }

    res.setHeader('Allow', ['GET', 'PUT', 'POST']);
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  } catch (error) {
    console.error('[orders/shipment] Error:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Shipment update failed' });
  }
}