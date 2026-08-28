/**
 * lib/courier.js  —  SERVER ONLY.
 *
 * Never import this from a component. Credentials are read from the server
 * environment and no courier call is ever proxied to the browser.
 *
 * Rules baked into this file:
 *  - No scraping. Only documented courier APIs are called.
 *  - No fabricated events and no fabricated delivery dates. If a courier does
 *    not return an ETA, none is written, and the UI shows the "will be updated"
 *    copy instead.
 *  - If credentials are absent, the courier is simply "manual" and the whole
 *    manual workflow (AWB + tracking URL + hand-set status) keeps working.
 */

import { COURIER_VALUES, SHIPMENT_STATUSES } from './orderStatus';

export class CourierUnavailableError extends Error {
  constructor(message, status = 409) {
    super(message);
    this.name = 'CourierUnavailableError';
    this.status = status;
  }
}

/* ------------------------------------------------------------------ */
/* Credential detection                                                */
/* ------------------------------------------------------------------ */

function shiprocketCredentials() {
  const token = process.env.SHIPROCKET_API_TOKEN || '';
  const email = process.env.SHIPROCKET_EMAIL || '';
  const password = process.env.SHIPROCKET_PASSWORD || '';
  if (token) return { token };
  if (email && password) return { email, password };
  return null;
}

function delhiveryCredentials() {
  const token = process.env.DELHIVERY_API_TOKEN || '';
  return token ? { token } : null;
}

/** Which couriers can actually be synced on this deployment right now. */
export function courierApiAvailability() {
  return {
    shiprocket: Boolean(shiprocketCredentials()),
    delhivery: Boolean(delhiveryCredentials()),
    anjani: false,
    india_post: false,
    other: false,
  };
}

export function hasCourierApi(courier) {
  return Boolean(courierApiAvailability()[courier]);
}

/* ------------------------------------------------------------------ */
/* Tracking URLs                                                       */
/* ------------------------------------------------------------------ */

/**
 * Only official, publicly documented tracking pages are constructed here.
 * Couriers without a stable public deep-link return null so the admin can
 * paste the exact URL the courier gave them.
 */
export function buildTrackingUrl(courier, trackingNumber) {
  const awb = encodeURIComponent(String(trackingNumber || '').trim());
  if (!awb) return '';

  switch (courier) {
    case 'shiprocket':
      return `https://shiprocket.co/tracking/${awb}`;
    case 'delhivery':
      return `https://www.delhivery.com/track/package/${awb}`;
    case 'india_post':
      // India Post's portal takes the consignment number through its own form,
      // so we link the official tracking page rather than invent a query string.
      return 'https://www.indiapost.gov.in/_layouts/15/DOP.Portal.Tracking/TrackConsignment.aspx';
    default:
      return '';
  }
}

/* ------------------------------------------------------------------ */
/* Status normalisation                                                */
/* ------------------------------------------------------------------ */

function normalizeShipmentStatus(raw) {
  const value = String(raw || '').toLowerCase();
  if (!value) return null;

  if (/(^|\b)(delivered|dlvd)\b/.test(value)) return 'delivered';
  if (value.includes('out for delivery') || value.includes('out_for_delivery')) return 'out_for_delivery';
  if (value.includes('rto') || value.includes('return')) return 'rto';
  if (value.includes('cancel')) return 'cancelled';
  if (
    value.includes('undelivered') ||
    value.includes('exception') ||
    value.includes('fail') ||
    value.includes('lost') ||
    value.includes('damag')
  ) {
    return 'exception';
  }
  if (
    value.includes('in transit') ||
    value.includes('in-transit') ||
    value.includes('transit') ||
    value.includes('dispatched') ||
    value.includes('shipped') ||
    value.includes('picked')
  ) {
    return 'in_transit';
  }
  if (value.includes('pickup') || value.includes('manifest') || value.includes('awb assigned')) {
    return 'pickup_scheduled';
  }
  return null;
}

function toDateOrNull(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function cleanText(value, max = 240) {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

/* ------------------------------------------------------------------ */
/* Shiprocket                                                          */
/* ------------------------------------------------------------------ */

const SHIPROCKET_BASE = 'https://apiv2.shiprocket.in/v1/external';
const tokenCache = global.__nidssShiprocketToken || { token: '', expiresAt: 0 };
if (!global.__nidssShiprocketToken) global.__nidssShiprocketToken = tokenCache;

async function shiprocketToken() {
  const credentials = shiprocketCredentials();
  if (!credentials) throw new CourierUnavailableError('Shiprocket is not configured on this server.');
  if (credentials.token) return credentials.token;

  if (tokenCache.token && tokenCache.expiresAt > Date.now()) return tokenCache.token;

  const response = await fetch(`${SHIPROCKET_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: credentials.email, password: credentials.password }),
  });

  if (!response.ok) {
    throw new CourierUnavailableError('Shiprocket rejected the stored credentials.', 502);
  }

  const payload = await response.json();
  if (!payload?.token) throw new CourierUnavailableError('Shiprocket did not return a session token.', 502);

  tokenCache.token = payload.token;
  // Shiprocket tokens last 10 days; refresh well before that.
  tokenCache.expiresAt = Date.now() + 8 * 24 * 60 * 60 * 1000;
  return tokenCache.token;
}

async function fetchShiprocket(trackingNumber) {
  const token = await shiprocketToken();
  const response = await fetch(
    `${SHIPROCKET_BASE}/courier/track/awb/${encodeURIComponent(trackingNumber)}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );

  if (response.status === 401 || response.status === 403) {
    tokenCache.token = '';
    tokenCache.expiresAt = 0;
    throw new CourierUnavailableError('Shiprocket session expired. Try syncing again.', 502);
  }
  if (!response.ok) throw new CourierUnavailableError('Shiprocket tracking is unavailable right now.', 502);

  const payload = await response.json();
  const data = payload?.tracking_data;
  const shipment = Array.isArray(data?.shipment_track) ? data.shipment_track[0] : null;
  const activities = Array.isArray(data?.shipment_track_activities) ? data.shipment_track_activities : [];

  const events = activities
    .map((activity) => ({
      status: cleanText(activity?.['sr-status-label'] || activity?.status, 80),
      description: cleanText(activity?.activity, 240),
      location: cleanText(activity?.location, 120),
      occurredAt: toDateOrNull(activity?.date),
    }))
    .filter((event) => event.occurredAt || event.description);

  return {
    shipmentStatus: normalizeShipmentStatus(shipment?.current_status || data?.shipment_status),
    estimatedDeliveryDate: toDateOrNull(shipment?.edd || data?.etd),
    deliveredAt: toDateOrNull(shipment?.delivered_date),
    shippedAt: toDateOrNull(shipment?.pickup_date),
    events,
  };
}

/* ------------------------------------------------------------------ */
/* Delhivery                                                           */
/* ------------------------------------------------------------------ */

async function fetchDelhivery(trackingNumber) {
  const credentials = delhiveryCredentials();
  if (!credentials) throw new CourierUnavailableError('Delhivery is not configured on this server.');

  const response = await fetch(
    `https://track.delhivery.com/api/v1/packages/json/?waybill=${encodeURIComponent(trackingNumber)}`,
    { headers: { Authorization: `Token ${credentials.token}`, Accept: 'application/json' } }
  );

  if (response.status === 401 || response.status === 403) {
    throw new CourierUnavailableError('Delhivery rejected the stored API token.', 502);
  }
  if (!response.ok) throw new CourierUnavailableError('Delhivery tracking is unavailable right now.', 502);

  const payload = await response.json();
  const shipment = Array.isArray(payload?.ShipmentData) ? payload.ShipmentData[0]?.Shipment : null;
  if (!shipment) throw new CourierUnavailableError('Delhivery has no record for that waybill yet.', 404);

  const scans = Array.isArray(shipment?.Scans) ? shipment.Scans : [];
  const events = scans
    .map((scan) => {
      const detail = scan?.ScanDetail || scan;
      return {
        status: cleanText(detail?.Scan || detail?.ScanType, 80),
        description: cleanText(detail?.Instructions || detail?.Scan, 240),
        location: cleanText(detail?.ScannedLocation, 120),
        occurredAt: toDateOrNull(detail?.ScanDateTime),
      };
    })
    .filter((event) => event.occurredAt || event.description)
    .reverse();

  return {
    shipmentStatus: normalizeShipmentStatus(shipment?.Status?.Status || shipment?.Status?.Instructions),
    estimatedDeliveryDate: toDateOrNull(shipment?.ExpectedDeliveryDate),
    deliveredAt: toDateOrNull(shipment?.DeliveryDate),
    shippedAt: toDateOrNull(shipment?.PickUpDate),
    events,
  };
}

/* ------------------------------------------------------------------ */
/* Public entry point                                                  */
/* ------------------------------------------------------------------ */

/**
 * Fetch live tracking for a shipment. Throws CourierUnavailableError when the
 * courier has no supported integration on this deployment, which the caller
 * surfaces as a friendly "keep using manual tracking" message.
 */
export async function fetchCourierTracking({ courier, trackingNumber }) {
  if (!COURIER_VALUES.includes(courier)) {
    throw new CourierUnavailableError('Unknown courier.', 400);
  }
  const awb = String(trackingNumber || '').trim();
  if (!awb) throw new CourierUnavailableError('Add a tracking number before syncing.', 400);

  let result;
  if (courier === 'shiprocket') result = await fetchShiprocket(awb);
  else if (courier === 'delhivery') result = await fetchDelhivery(awb);
  else {
    throw new CourierUnavailableError(
      'This courier has no automatic tracking. Update the shipment details by hand.',
      409
    );
  }

  // Defensive: never let an unexpected courier string reach the schema enum.
  if (result.shipmentStatus && !SHIPMENT_STATUSES.includes(result.shipmentStatus)) {
    result.shipmentStatus = null;
  }
  return result;
}