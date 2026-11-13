// lib/leadMetrics.js
// ---------------------------------------------------------------------------
// Pure calculations for the WhatsApp leads CRM and its dashboard (no database,
// no Next.js), shared by the API routes and `node --test`.
//
// Definitions (see docs/analytics-privacy-plan.md §7):
//   lead         = one enquiry registered in the CRM (a "conversation")
//   customer     = one person/business, keyed by phone number
//   quoted       = a quotation was sent (status reached quotation_sent or later)
//   converted    = an order was confirmed for the lead
//   order value  = agreed value of the confirmed order (NOT money received)
//   received     = Σ advance + payment − Σ refund actually recorded
//   outstanding  = order value − received (only when an order value exists)
// ---------------------------------------------------------------------------

export const LEAD_STATUSES = [
  'new',
  'contacted',
  'qualified',
  'quotation_sent',
  'negotiating',
  'converted',
  'lost',
  'follow_up',
];

export const LEAD_STATUS_LABELS = {
  new: 'New',
  contacted: 'Contacted',
  qualified: 'Qualified',
  quotation_sent: 'Quotation sent',
  negotiating: 'Negotiating',
  converted: 'Converted',
  lost: 'Lost',
  follow_up: 'Follow-up required',
};

export const PAYMENT_KINDS = ['advance', 'payment', 'refund'];
export const PAYMENT_METHODS = ['upi', 'bank_transfer', 'cash', 'razorpay', 'other'];

// Statuses that mean the lead got at least that far.
const QUALIFIED_OR_LATER = new Set(['qualified', 'quotation_sent', 'negotiating', 'converted']);
const QUOTED_OR_LATER = new Set(['quotation_sent', 'negotiating', 'converted']);

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;

/**
 * Normalises a phone number to E.164 ("+919876543210").
 * Indian numbers may be typed without a country code; anything else must
 * start with "+" so we never guess a foreign country.
 */
export function normalisePhone(input) {
  const raw = String(input || '').trim();
  if (!raw) return null;
  const plus = raw.startsWith('+') || raw.startsWith('00');
  let digits = raw.replace(/\D/g, '');
  if (raw.startsWith('00')) digits = digits.slice(2);

  if (plus) {
    return digits.length >= 8 && digits.length <= 15 && !digits.startsWith('0') ? `+${digits}` : null;
  }
  if (digits.length === 10 && /^[6-9]/.test(digits)) return `+91${digits}`;
  if (digits.length === 11 && digits.startsWith('0') && /^[6-9]/.test(digits[1])) return `+91${digits.slice(1)}`;
  if (digits.length === 12 && digits.startsWith('91') && /^[6-9]/.test(digits[2])) return `+${digits}`;
  return null;
}

/** "+919876543210" → "+91 ••••• 43210" for places that must not show full numbers. */
export function maskPhone(phone) {
  const value = String(phone || '');
  if (value.length < 6) return '••••';
  return `${value.slice(0, 3)} ••••• ${value.slice(-5)}`;
}

/** Money for one lead from its recorded payments. Never infers payment from status. */
export function leadMoney(orderValue, payments = []) {
  let advance = 0;
  let paid = 0;
  let refunded = 0;
  for (const payment of payments) {
    const amount = Math.max(0, Number(payment?.amount) || 0);
    if (payment?.kind === 'advance') advance += amount;
    else if (payment?.kind === 'payment') paid += amount;
    else if (payment?.kind === 'refund') refunded += amount;
  }
  const received = round2(advance + paid - refunded);
  const hasValue = orderValue !== null && orderValue !== undefined && orderValue !== '' && Number.isFinite(Number(orderValue));
  return {
    advance: round2(advance),
    received,
    refunded: round2(refunded),
    orderValue: hasValue ? round2(orderValue) : null,
    outstanding: hasValue ? round2(Number(orderValue) - received) : null,
  };
}

/** Every status a lead has been in (history + current). */
export function statusesReached(lead) {
  const reached = new Set((lead?.statusHistory || []).map((entry) => entry?.status).filter(Boolean));
  if (lead?.status) reached.add(lead.status);
  return reached;
}

export function reachedQualified(lead) {
  return [...statusesReached(lead)].some((status) => QUALIFIED_OR_LATER.has(status));
}

export function reachedQuoted(lead) {
  return [...statusesReached(lead)].some((status) => QUOTED_OR_LATER.has(status))
    || (lead?.quotedAmount !== null && lead?.quotedAmount !== undefined && lead?.quotedAmount !== '');
}

export function isConverted(lead) {
  return lead?.status === 'converted';
}

/** a ÷ b as a percentage with one decimal, or null when b is 0 ("not enough data"). */
export function rate(numerator, denominator) {
  if (!denominator) return null;
  return Math.round((numerator / denominator) * 1000) / 10;
}

/** The source used for reporting: a manual correction wins, then first touch, else unknown. */
export function effectiveSource(lead) {
  const attribution = lead?.attribution || {};
  if (attribution.manualSource?.group) return attribution.manualSource;
  if (attribution.firstTouch?.group) return attribution.firstTouch;
  return { group: 'unknown', name: 'Unknown' };
}

/**
 * Funnel + money for a set of leads (one cohort, usually "enquired in the
 * date range"). `paymentsByLead` maps lead id → payments.
 */
export function summariseLeads(leads = [], paymentsByLead = new Map()) {
  const customers = new Set();
  const repeatCount = new Map();
  let qualified = 0;
  let quoted = 0;
  let converted = 0;
  let lost = 0;
  let open = 0;
  let quotedValue = 0;
  let bookedValue = 0;
  let received = 0;
  let outstanding = 0;
  let withRefCode = 0;
  const conversionDays = [];

  for (const lead of leads) {
    const customerId = String(lead.customer?._id || lead.customer || '');
    if (customerId) {
      customers.add(customerId);
      repeatCount.set(customerId, (repeatCount.get(customerId) || 0) + 1);
    }
    if (lead.refCode) withRefCode += 1;
    if (reachedQualified(lead)) qualified += 1;
    if (reachedQuoted(lead)) {
      quoted += 1;
      if (Number.isFinite(Number(lead.quotedAmount))) quotedValue += Number(lead.quotedAmount) || 0;
    }
    if (lead.status === 'lost') lost += 1;
    else if (!isConverted(lead)) open += 1;

    const money = leadMoney(lead.orderValue, paymentsByLead.get(String(lead._id)) || []);
    received += money.received;

    if (isConverted(lead)) {
      converted += 1;
      if (money.orderValue !== null) {
        bookedValue += money.orderValue;
        outstanding += money.outstanding;
      }
      if (lead.convertedAt && lead.enquiryAt) {
        const days = (new Date(lead.convertedAt) - new Date(lead.enquiryAt)) / 86400000;
        if (Number.isFinite(days) && days >= 0) conversionDays.push(days);
      }
    }
  }

  const total = leads.length;
  const avgDaysToConvert = conversionDays.length
    ? Math.round((conversionDays.reduce((a, b) => a + b, 0) / conversionDays.length) * 10) / 10
    : null;

  return {
    leads: total,
    customers: customers.size,
    repeatCustomers: [...repeatCount.values()].filter((count) => count > 1).length,
    withRefCode,
    qualified,
    quoted,
    converted,
    lost,
    open,
    quotedValue: round2(quotedValue),
    bookedValue: round2(bookedValue),
    received: round2(received),
    outstanding: round2(outstanding),
    avgDaysToConvert,
    rates: {
      qualified: rate(qualified, total),
      converted: rate(converted, total),
      qualifiedToConverted: rate(converted, qualified),
      lost: rate(lost, total),
    },
    revenuePerLead: total ? round2(bookedValue / total) : null,
    revenuePerConverted: converted ? round2(bookedValue / converted) : null,
  };
}

/** Leads grouped by effective source, each with the same funnel numbers. */
export function leadsBySource(leads = [], paymentsByLead = new Map()) {
  const groups = new Map();
  for (const lead of leads) {
    const source = effectiveSource(lead);
    const key = `${source.group}|${source.name}`;
    if (!groups.has(key)) groups.set(key, { group: source.group, name: source.name, leads: [] });
    groups.get(key).leads.push(lead);
  }
  return [...groups.values()]
    .map(({ group, name, leads: rows }) => {
      const summary = summariseLeads(rows, paymentsByLead);
      return {
        group,
        name,
        leads: summary.leads,
        converted: summary.converted,
        conversionRate: summary.rates.converted,
        bookedValue: summary.bookedValue,
        received: summary.received,
      };
    })
    .sort((a, b) => b.leads - a.leads);
}
