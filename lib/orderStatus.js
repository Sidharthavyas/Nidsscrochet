/**
 * lib/orderStatus.js
 * Single source of truth for order fulfilment state.
 *
 * WHY THIS EXISTS
 * ---------------
 * The original schema kept one `status` field that mixed payment lifecycle
 * ('pending' | 'created' | 'paid' | 'failed' | 'refunded') with fulfilment
 * ('processing' | 'shipped' | 'delivered'). Analytics, reviews, the expiry
 * cron and the Razorpay webhooks all read that field, so it CANNOT change.
 *
 * So `status` stays exactly as-is (legacy, authoritative for payment +
 * analytics), and a new `fulfillmentStatus` field carries the standardized
 * handmade pipeline. The two are always written together, and legacy orders
 * that predate `fulfillmentStatus` are resolved from `status` on read.
 *
 * This module is isomorphic — safe to import from API routes and React.
 */

/* ------------------------------------------------------------------ */
/* Standardized internal backend statuses                              */
/* ------------------------------------------------------------------ */

export const FULFILLMENT_STATUSES = [
  'PENDING',
  'CONFIRMED',
  'HANDMAKING',
  'FINISHING',
  'PACKED',
  'SHIPPED',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
];

export const FULFILLMENT_LABELS = {
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  HANDMAKING: 'Handmaking',
  FINISHING: 'Finishing',
  PACKED: 'Packed',
  SHIPPED: 'Shipped',
  OUT_FOR_DELIVERY: 'Out for delivery',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

/** Ordering used for "never move a customer backwards" guards. */
export const FULFILLMENT_RANK = {
  PENDING: 0,
  CONFIRMED: 1,
  HANDMAKING: 2,
  FINISHING: 3,
  PACKED: 4,
  SHIPPED: 5,
  OUT_FOR_DELIVERY: 6,
  DELIVERED: 7,
  CANCELLED: 99,
};

export function fulfillmentRank(status) {
  return Object.prototype.hasOwnProperty.call(FULFILLMENT_RANK, status)
    ? FULFILLMENT_RANK[status]
    : -1;
}

/**
 * Admin-settable transitions. PENDING deliberately only allows CANCELLED —
 * an unpaid online order becomes CONFIRMED through payment verification,
 * never by hand.
 */
export const ALLOWED_FULFILLMENT_TRANSITIONS = {
  PENDING: ['CANCELLED'],
  CONFIRMED: ['HANDMAKING', 'FINISHING', 'PACKED', 'CANCELLED'],
  HANDMAKING: ['CONFIRMED', 'FINISHING', 'PACKED', 'CANCELLED'],
  FINISHING: ['HANDMAKING', 'PACKED', 'CANCELLED'],
  PACKED: ['HANDMAKING', 'FINISHING', 'SHIPPED', 'CANCELLED'],
  SHIPPED: ['OUT_FOR_DELIVERY', 'DELIVERED'],
  OUT_FOR_DELIVERY: ['SHIPPED', 'DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

export function canTransition(from, to) {
  if (from === to) return true;
  const allowed = ALLOWED_FULFILLMENT_TRANSITIONS[from] || [];
  return allowed.includes(to);
}

/* ------------------------------------------------------------------ */
/* Legacy `status` bridge                                              */
/* ------------------------------------------------------------------ */

/** Legacy values that mean "this order is over, nothing is being made". */
const LEGACY_TERMINAL = new Set(['cancelled', 'refunded', 'failed']);

/**
 * Legacy status to write alongside a fulfilment status, so that analytics,
 * the reviews gate and the refund flow keep reading the values they expect.
 * COD orders live at legacy 'processing' from creation and must never be
 * flipped to 'paid' before the cash is actually collected.
 */
export function legacyStatusFor(fulfillmentStatus, order = {}) {
  switch (fulfillmentStatus) {
    case 'PENDING':
      return ['pending', 'created'].includes(order.status) ? order.status : 'pending';
    case 'CONFIRMED':
      return order.paymentMethod === 'cod' ? 'processing' : 'paid';
    case 'HANDMAKING':
    case 'FINISHING':
    case 'PACKED':
      return 'processing';
    case 'SHIPPED':
    case 'OUT_FOR_DELIVERY':
      return 'shipped';
    case 'DELIVERED':
      return 'delivered';
    case 'CANCELLED':
      return 'cancelled';
    default:
      return order.status || 'pending';
  }
}

/** Coarse fulfilment state implied by a legacy-only order. */
function fulfillmentFromLegacy(status) {
  switch (status) {
    case 'pending':
    case 'created':
      return 'PENDING';
    // 'processing' is deliberately mapped to CONFIRMED rather than HANDMAKING:
    // it is the state every COD order is born into, and we would rather
    // under-promise than tell a customer their piece is on the hook already.
    case 'paid':
    case 'processing':
      return 'CONFIRMED';
    case 'shipped':
      return 'SHIPPED';
    case 'delivered':
      return 'DELIVERED';
    case 'cancelled':
    case 'refunded':
    case 'failed':
      return 'CANCELLED';
    default:
      return 'PENDING';
  }
}

/**
 * The one function every screen should call. Legacy `status` wins for terminal
 * states (so a webhook refund or an admin cancel can never be masked by a stale
 * fulfillmentStatus), and otherwise the stored fulfilment value refines it.
 */
export function resolveFulfillmentStatus(order) {
  if (!order) return 'PENDING';
  const legacy = order.status;

  if (LEGACY_TERMINAL.has(legacy)) return 'CANCELLED';
  if (legacy === 'delivered') return 'DELIVERED';

  const stored = order.fulfillmentStatus;

  // An admin cancellation is final the moment it is recorded. The legacy
  // `status` may still read 'paid' for a while — a Razorpay refund only flips
  // it to 'cancelled' when the refund.processed webhook lands — but the order
  // must never be shown as still in production in the meantime. Without this,
  // a cancelled order kept displaying as Pending/Confirmed on both screens.
  if (stored === 'CANCELLED') return 'CANCELLED';

  if (stored && FULFILLMENT_STATUSES.includes(stored)) {
    if (['pending', 'created'].includes(legacy)) return 'PENDING';
    // A legacy 'shipped' order is at least SHIPPED, whatever the stored value says.
    if (legacy === 'shipped' && fulfillmentRank(stored) < FULFILLMENT_RANK.SHIPPED) return 'SHIPPED';
    return stored;
  }

  return fulfillmentFromLegacy(legacy);
}

/**
 * Accepts either a standardized status ('PACKED') or a legacy one ('shipped')
 * so older clients and integrations keep working. Returns null if unusable.
 */
export function normalizeFulfillmentInput(value) {
  const raw = String(value || '').trim();
  if (!raw) return null;

  const upper = raw.toUpperCase();
  if (FULFILLMENT_STATUSES.includes(upper)) return upper;

  switch (raw.toLowerCase()) {
    case 'paid':
      return 'CONFIRMED';
    case 'processing':
      return 'HANDMAKING';
    case 'shipped':
      return 'SHIPPED';
    case 'delivered':
      return 'DELIVERED';
    case 'cancelled':
      return 'CANCELLED';
    default:
      return null;
  }
}

/** Legacy statuses that imply a fulfilment state on orders predating the field. */
export const LEGACY_IMPLIED_FULFILLMENT = {
  PENDING: ['pending', 'created'],
  CONFIRMED: ['paid', 'processing'],
  HANDMAKING: [],
  FINISHING: [],
  PACKED: [],
  SHIPPED: ['shipped'],
  OUT_FOR_DELIVERY: [],
  DELIVERED: ['delivered'],
  CANCELLED: ['cancelled', 'refunded', 'failed'],
};

export const LEGACY_TERMINAL_STATUSES = ['cancelled', 'refunded', 'failed'];

/* ------------------------------------------------------------------ */
/* Grouping — one vocabulary shared by the admin and customer filters  */
/* ------------------------------------------------------------------ */

/**
 * Nine internal stages are useful to the maker and overwhelming to the buyer,
 * so the customer sees four buckets. Both screens derive from
 * resolveFulfillmentStatus(), so a status can never appear in two places.
 */
export const ORDER_GROUPS = [
  {
    key: 'active',
    label: 'In progress',
    statuses: ['PENDING', 'CONFIRMED', 'HANDMAKING', 'FINISHING', 'PACKED'],
  },
  {
    key: 'shipping',
    label: 'On the way',
    statuses: ['SHIPPED', 'OUT_FOR_DELIVERY'],
  },
  {
    key: 'delivered',
    label: 'Delivered',
    statuses: ['DELIVERED'],
  },
  {
    key: 'cancelled',
    label: 'Cancelled',
    statuses: ['CANCELLED'],
  },
];

export function orderGroupKey(order) {
  const status = resolveFulfillmentStatus(order);
  const group = ORDER_GROUPS.find((entry) => entry.statuses.includes(status));
  return group ? group.key : 'active';
}

/** Legacy tone key, used only so existing CSS `[data-status]` rules still apply. */
export function fulfillmentTone(fulfillmentStatus) {
  switch (fulfillmentStatus) {
    case 'PENDING':
      return 'pending';
    case 'CONFIRMED':
      return 'paid';
    case 'HANDMAKING':
    case 'FINISHING':
    case 'PACKED':
      return 'processing';
    case 'SHIPPED':
    case 'OUT_FOR_DELIVERY':
      return 'shipped';
    case 'DELIVERED':
      return 'delivered';
    case 'CANCELLED':
      return 'cancelled';
    default:
      return 'pending';
  }
}

/* ------------------------------------------------------------------ */
/* Payment status                                                      */
/* ------------------------------------------------------------------ */

export function getPaymentBadge(order) {
  const paymentStatus = order?.paymentStatus;
  const legacy = order?.status;

  if (paymentStatus === 'paid') return { key: 'paid', label: 'Paid', tone: 'paid' };
  if (paymentStatus === 'refunded') return { key: 'refunded', label: 'Refunded', tone: 'cancelled' };
  if (paymentStatus === 'refund_pending') {
    return { key: 'refund_pending', label: 'Refund pending', tone: 'processing' };
  }
  if (paymentStatus === 'failed' || legacy === 'failed') {
    return { key: 'failed', label: 'Failed', tone: 'failed' };
  }
  if (paymentStatus === 'cod_due') return { key: 'pending', label: 'Pending (COD)', tone: 'pending' };
  return { key: 'pending', label: 'Pending', tone: 'pending' };
}

/** Payment states an admin may set by hand. Online payments stay Razorpay-owned. */
export const MANUAL_PAYMENT_STATUSES = ['cod_due', 'paid'];

export function canEditPaymentStatus(order) {
  return (
    order?.paymentMethod === 'cod' &&
    MANUAL_PAYMENT_STATUSES.includes(order?.paymentStatus) &&
    !LEGACY_TERMINAL.has(order?.status)
  );
}

/* ------------------------------------------------------------------ */
/* Customer-facing handmade journey                                    */
/* ------------------------------------------------------------------ */

export const CUSTOMER_STAGES = [
  {
    key: 'CONFIRMED',
    icon: '♡',
    title: 'Order received',
    description: 'Your order is safely with us.',
  },
  {
    key: 'HANDMAKING',
    icon: '🧶',
    title: 'Being handmade',
    description: 'Your crochet piece is being carefully crafted by hand.',
  },
  {
    key: 'FINISHING',
    icon: '✨',
    title: 'Finishing touches',
    description: "We're checking the little details and getting your piece ready.",
  },
  {
    key: 'PACKED',
    icon: '📦',
    title: 'Packed with care',
    description: 'Your handmade piece has been wrapped and packed safely.',
  },
  {
    key: 'SHIPPED',
    icon: '🚚',
    title: 'On its way to you',
    description: 'Your handmade piece has left us and is travelling your way.',
  },
  {
    key: 'OUT_FOR_DELIVERY',
    icon: '🏠',
    title: 'Almost at your door',
    description: 'Your order is out for delivery.',
  },
  {
    key: 'DELIVERED',
    icon: '💗',
    title: 'Delivered',
    description: 'Your handmade piece has arrived.',
  },
];

export const HANDMADE_NOTE =
  'Every piece is handmade by us, so your order takes a little journey before it reaches you. 🧶';

export const NO_ETA_MESSAGE =
  'Delivery date will be updated once your courier provides an estimate.';

function cancelledMetaFor(order) {
  if (order?.status === 'refunded' || order?.paymentStatus === 'refunded') {
    return {
      icon: '↩︎',
      title: 'Order refunded',
      description: 'This order was cancelled and the amount has been sent back to you.',
    };
  }
  if (order?.status === 'failed') {
    return {
      icon: '✕',
      title: 'Payment didn’t go through',
      description: 'This order was never completed, so nothing was made or sent.',
    };
  }
  return {
    icon: '✕',
    title: 'Order cancelled',
    description: 'This order was cancelled. Nothing is being made for it.',
  };
}

/**
 * Everything the customer timeline needs, from a raw order document.
 * currentIndex is -1 while the order is still awaiting payment.
 */
export function getOrderJourney(order) {
  const fulfillmentStatus = resolveFulfillmentStatus(order);

  if (fulfillmentStatus === 'CANCELLED') {
    return {
      fulfillmentStatus,
      cancelled: true,
      awaitingPayment: false,
      currentIndex: -1,
      current: null,
      stages: CUSTOMER_STAGES,
      cancelledMeta: cancelledMetaFor(order),
    };
  }

  if (fulfillmentStatus === 'PENDING') {
    return {
      fulfillmentStatus,
      cancelled: false,
      awaitingPayment: true,
      currentIndex: -1,
      current: null,
      stages: CUSTOMER_STAGES,
      cancelledMeta: null,
    };
  }

  const currentIndex = CUSTOMER_STAGES.findIndex((stage) => stage.key === fulfillmentStatus);
  return {
    fulfillmentStatus,
    cancelled: false,
    awaitingPayment: false,
    currentIndex,
    current: CUSTOMER_STAGES[currentIndex] || null,
    stages: CUSTOMER_STAGES,
    cancelledMeta: null,
  };
}

/* ------------------------------------------------------------------ */
/* Courier / shipment vocabulary                                       */
/* ------------------------------------------------------------------ */

export const COURIERS = [
  { value: 'shiprocket', label: 'Shiprocket' },
  { value: 'delhivery', label: 'Delhivery' },
  { value: 'anjani', label: 'Anjani Courier' },
  { value: 'india_post', label: 'India Post' },
  { value: 'other', label: 'Other / Manual' },
];

export const COURIER_VALUES = COURIERS.map((courier) => courier.value);

export function courierLabel(order) {
  const courier = order?.shipment?.courier;
  if (!courier) return '';
  if (courier === 'other') return order?.shipment?.courierName || 'Courier';
  const match = COURIERS.find((entry) => entry.value === courier);
  return match ? match.label : courier;
}

export const SHIPMENT_STATUSES = [
  'not_shipped',
  'pickup_scheduled',
  'in_transit',
  'out_for_delivery',
  'delivered',
  'exception',
  'rto',
  'cancelled',
];

export const SHIPMENT_STATUS_LABELS = {
  not_shipped: 'Not shipped',
  pickup_scheduled: 'Pickup scheduled',
  in_transit: 'In transit',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  exception: 'Exception',
  rto: 'Returning to us',
  cancelled: 'Cancelled',
};

/** Courier state to internal fulfilment state. Null means "leave it alone". */
export function fulfillmentFromShipmentStatus(shipmentStatus) {
  switch (shipmentStatus) {
    case 'in_transit':
      return 'SHIPPED';
    case 'out_for_delivery':
      return 'OUT_FOR_DELIVERY';
    case 'delivered':
      return 'DELIVERED';
    default:
      return null;
  }
}