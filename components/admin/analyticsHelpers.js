// components/admin/analyticsHelpers.js
// Place names, time labels and the CSV / PDF exports for the admin Overview.
// The exports use exactly the data on screen for the selected range.

// ---------------------------------------------------------------------------
// Places
// ---------------------------------------------------------------------------

import { countryFlag, countryName } from '../../lib/countries';

export { countryFlag, countryName };

// ISO 3166-2:IN subdivision codes (both the older and current codes Vercel may send).
const INDIA_STATES = {
  AN: 'Andaman & Nicobar', AP: 'Andhra Pradesh', AR: 'Arunachal Pradesh', AS: 'Assam',
  BR: 'Bihar', CH: 'Chandigarh', CT: 'Chhattisgarh', CG: 'Chhattisgarh',
  DN: 'Dadra & Nagar Haveli and Daman & Diu', DH: 'Dadra & Nagar Haveli and Daman & Diu',
  DD: 'Daman & Diu', DL: 'Delhi', GA: 'Goa', GJ: 'Gujarat', HR: 'Haryana',
  HP: 'Himachal Pradesh', JK: 'Jammu & Kashmir', JH: 'Jharkhand', KA: 'Karnataka',
  KL: 'Kerala', LA: 'Ladakh', LD: 'Lakshadweep', MP: 'Madhya Pradesh', MH: 'Maharashtra',
  MN: 'Manipur', ML: 'Meghalaya', MZ: 'Mizoram', NL: 'Nagaland', OR: 'Odisha', OD: 'Odisha',
  PY: 'Puducherry', PB: 'Punjab', RJ: 'Rajasthan', SK: 'Sikkim', TN: 'Tamil Nadu',
  TG: 'Telangana', TS: 'Telangana', TR: 'Tripura', UP: 'Uttar Pradesh', UT: 'Uttarakhand',
  UK: 'Uttarakhand', WB: 'West Bengal',
};

export function regionName(country, region) {
  if (!region) return 'Unknown';
  if (country === 'IN' && INDIA_STATES[region]) return INDIA_STATES[region];
  return `${region}, ${countryName(country)}`;
}

// ---------------------------------------------------------------------------
// Time labels ("2026-10-30" days, "2026-10-30T14" hours, store-local)
// ---------------------------------------------------------------------------

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function hourLabel(hour) {
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h} ${hour < 12 ? 'AM' : 'PM'}`;
}

/** Short axis label: "30 Oct" or "2 PM". */
export function bucketTick(key, granularity) {
  const [date, hour] = String(key).split('T');
  if (granularity === 'hour' && hour !== undefined) return hourLabel(Number(hour));
  const [, m, d] = date.split('-').map(Number);
  return `${d} ${MONTHS[m - 1] || ''}`;
}

/** Full label: "Thu, 30 Oct 2026" or "30 Oct, 2 PM – 3 PM". */
export function bucketLabel(key, granularity) {
  const [date, hour] = String(key).split('T');
  const [y, m, d] = date.split('-').map(Number);
  if (granularity === 'hour' && hour !== undefined) {
    const h = Number(hour);
    return `${d} ${MONTHS[m - 1]}, ${hourLabel(h)} – ${hourLabel((h + 1) % 24)}`;
  }
  const weekday = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' });
  return `${weekday}, ${d} ${MONTHS[m - 1]} ${y}`;
}

export function rangeLabel(range) {
  return range === '1' ? 'Last 24 hours' : `Last ${range} days`;
}

// ---------------------------------------------------------------------------
// Report rows shared by CSV and PDF
// ---------------------------------------------------------------------------

const GROUP_LABELS = { ai: 'AI assistants', search: 'Search', social: 'Social', direct: 'Direct', other: 'Other' };

/** [{ title, columns, rows }] — every table in the report, from the summary payload. */
export function buildReportTables(data) {
  const granularity = data.range?.granularity || 'day';
  const k = data.kpis || {};
  const tables = [];

  tables.push({
    title: 'Summary',
    columns: ['Metric', 'Value'],
    rows: [
      ['Browsers measured (consented + old method)', k.visitors], ['Sessions', k.sessions],
      ['Consented browsers', k.consentedBrowsers ?? 0], ['Consented sessions', k.consentedSessions ?? 0],
      ['Old-method visitors (may be overstated)', k.oldMethodVisitors ?? 0],
      ['Page views (all)', k.pageViews], ['Page views from visitors who declined analytics', k.anonymousPageViews ?? 0],
      ['Product views', k.productViews], ['Collection views', k.collectionViews],
      ['Add to cart', k.addToCarts], ['Checkouts started', k.checkoutsStarted],
      ['Orders (confirmed)', k.orders], ['Online orders', k.onlineOrders], ['COD orders', k.codOrders],
      ['Revenue (INR)', k.revenue], ['Average order value (INR)', k.averageOrderValue],
      ['Website conversion rate (%)', k.conversionRate ?? 'Not measured'],
      ['WhatsApp taps (all visitors)', data.whatsapp?.taps ?? data.enquiries?.whatsapp?.taps ?? 0],
      ['Consented browsers that tapped WhatsApp', data.whatsapp?.uniqueConsentedClickers ?? 0],
      ['Test orders excluded', data.money?.testOrders?.count ?? 0],
    ],
  });

  // WhatsApp taps and website money — aggregates only.
  if (data.whatsapp) {
    tables.push({
      title: 'WhatsApp funnel',
      columns: ['Step', 'Value', 'Definition', 'Consent-dependent', 'Completeness'],
      rows: data.whatsapp.funnel.map((step) => [
        step.label, step.value, step.definition, step.consentDependent ? 'Yes' : 'No', step.completeness,
      ]),
    });
    const m = data.money || {};
    tables.push({
      title: 'Website orders',
      columns: ['Channel', 'Orders', 'Order value booked (INR)', 'Amount received (INR)', 'Refunded (INR)'],
      rows: [
        ['Website checkout', m.website?.orders ?? 0, m.website?.booked ?? 0, m.website?.received ?? 0, m.website?.refunded ?? 0],
        ['Test orders (excluded)', m.testOrders?.count ?? 0, m.testOrders?.value ?? 0, '', ''],
      ],
    });
    tables.push({
      title: 'WhatsApp buttons',
      columns: ['Button', 'Taps (consented)', 'Taps (anonymous)', 'Consented browsers'],
      rows: (data.whatsapp.byButton || []).map((row) => [row.cta, row.taps, row.anonymousTaps, row.people]),
    });
  }

  if (data.measurement) {
    tables.push({
      title: 'Measurement notes',
      columns: ['Note'],
      rows: [
        [`Before ${data.measurement.consentBannerLaunch?.slice(0, 10)}: earlier method.`],
        [`${data.measurement.consentBannerLaunch?.slice(0, 10)} to ${data.measurement.newMethodSince?.slice(0, 10) || 'deployment'}: visitor, session and unique-clicker counts overstated; records not rewritten.`],
        ['After the change: consented browsers measured; others only as anonymous daily counts.'],
        ...(data.measurement.anonymousUnavailableReason ? [[data.measurement.anonymousUnavailableReason]] : []),
      ],
    });
  }

  tables.push({
    title: granularity === 'hour' ? 'Traffic by hour' : 'Traffic by day',
    columns: [granularity === 'hour' ? 'Hour' : 'Date', 'Browsers measured', 'Page views (all)', 'Consented browsers tapping WhatsApp'],
    rows: (data.daily || []).map((row) => [bucketLabel(row.date, granularity), row.visitors, row.views, row.whatsapp || 0]),
  });

  const sources = [];
  for (const [group, items] of Object.entries(data.sources?.byGroup || {})) {
    for (const item of items) sources.push([GROUP_LABELS[group] || group, item.name, item.sessions]);
  }
  sources.sort((a, b) => b[2] - a[2]);
  tables.push({ title: 'Traffic sources', columns: ['Group', 'Source', 'Sessions'], rows: sources });

  const quality = data.sourceQuality;
  if (quality?.rows?.length) {
    tables.push({
      title: 'Visit quality by source',
      columns: ['Source', 'Sessions', 'Pages per visit', 'Avg seconds', 'Engaged %', 'One page no action %', 'Agent-like %', 'WhatsApp sessions', 'Add-to-cart sessions', 'Desktop %'],
      rows: quality.rows.map((r) => [r.source, r.sessions, r.pagesPerSession, r.avgSeconds, r.engagedPct, r.singlePagePct, r.agentLikePct, r.whatsappSessions, r.cartSessions, r.desktopPct]),
    });
  }
  if (quality?.chatgpt) {
    tables.push({
      title: 'ChatGPT sessions by measurement',
      columns: ['Measured by', 'Sessions', 'Pages per visit', 'Avg seconds', 'Engaged %', 'Agent-like %', 'WhatsApp sessions', 'From ChatGPT link (utm) %'],
      rows: quality.chatgpt.byMethod.map((r) => [r.method === 'consented' ? 'Accepted analytics' : 'Earlier method', r.sessions, r.pagesPerSession, r.avgSeconds, r.engagedPct, r.agentLikePct, r.whatsappSessions, r.taggedPct]),
    });
    tables.push({
      title: 'ChatGPT landing pages',
      columns: ['Page', 'Sessions'],
      rows: quality.chatgpt.landingPages.map((r) => [r.name, r.sessions]),
    });
  }

  tables.push({
    title: 'Devices',
    columns: ['Device', 'Sessions'],
    rows: Object.entries(data.devices || {}).map(([device, n]) => [device, n]),
  });

  const loc = data.locations || {};
  tables.push({
    title: 'Countries',
    columns: ['Country', 'Unique visitors'],
    rows: (loc.countries || []).map((r) => [countryName(r.country), r.visitors]),
  });
  tables.push({
    title: 'States / regions',
    columns: ['State / region', 'Country', 'Unique visitors'],
    rows: (loc.regions || []).map((r) => [regionName(r.country, r.region), countryName(r.country), r.visitors]),
  });
  tables.push({
    title: 'Cities',
    columns: ['City', 'State / region', 'Country', 'Unique visitors'],
    rows: (loc.cities || []).map((r) => [r.city, regionName(r.country, r.region), countryName(r.country), r.visitors]),
  });

  tables.push({
    title: 'Top products',
    columns: ['Product', 'Views', 'Visitors', 'Add to cart', 'Orders', 'Units', 'Revenue (INR)'],
    rows: (data.topProducts || []).map((p) => [p.name, p.views, p.visitors, p.addToCart, p.orders, p.units, p.revenue]),
  });

  tables.push({
    title: 'Top collections',
    columns: ['Collection', 'Views', 'Visitors'],
    rows: (data.topCollections || []).map((c) => [c.name, c.views, c.visitors]),
  });

  tables.push({
    title: 'Checkout funnel',
    columns: ['Step', 'Visitors'],
    rows: (data.funnel || []).map((s) => [s.label, s.value]),
  });

  return tables;
}

// ---------------------------------------------------------------------------
// CSV
// ---------------------------------------------------------------------------

const csvCell = (value) => {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export function downloadCsv(data, range) {
  const lines = [
    ['Nidsscrochet analytics'],
    ['Range', rangeLabel(range)],
    ['From', new Date(data.range?.start).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })],
    ['Generated', new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })],
    [],
  ];
  for (const table of buildReportTables(data)) {
    lines.push([table.title], table.columns, ...table.rows, []);
  }
  // BOM so Excel opens ₹ and accented city names correctly.
  const csv = `﻿${lines.map((row) => row.map(csvCell).join(',')).join('\r\n')}`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `nidsscrochet-analytics-${range === '1' ? '24h' : `${range}d`}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------------------------------------------------------------------------
// PDF (a clean printable report; the browser's "Save as PDF" does the rest)
// ---------------------------------------------------------------------------

const escapeHtml = (value) => String(value ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// The on-screen chart uses CSS variables; the report window has none.
const SVG_COLOURS = {
  'var(--rose)': '#b93561', 'var(--butter)': '#e0a92a', 'var(--soft-line)': '#eee4e7',
  'var(--line-strong)': '#cdbbc1', 'var(--muted)': '#806b73', 'var(--ink)': '#3b1725',
};

export function openPdfReport(data, range, chartSvg) {
  const win = window.open('', '_blank');
  if (!win) return false;

  let chart = chartSvg ? chartSvg.outerHTML : '';
  for (const [variable, hex] of Object.entries(SVG_COLOURS)) chart = chart.split(variable).join(hex);

  const tables = buildReportTables(data)
    .filter((table) => table.rows.length > 0)
    .map((table) => `
      <h2>${escapeHtml(table.title)}</h2>
      <table>
        <thead><tr>${table.columns.map((c) => `<th>${escapeHtml(c)}</th>`).join('')}</tr></thead>
        <tbody>${table.rows.map((row) => `<tr>${row.map((cell, i) => `<td${i > 0 && typeof cell === 'number' ? ' class="num"' : ''}>${escapeHtml(typeof cell === 'number' ? cell.toLocaleString('en-IN') : cell)}</td>`).join('')}</tr>`).join('')}</tbody>
      </table>`)
    .join('');

  win.document.write(`<!doctype html><html><head><meta charset="utf-8">
<title>Nidsscrochet analytics — ${escapeHtml(rangeLabel(range))}</title>
<style>
  body { font-family: -apple-system, 'Segoe UI', Roboto, Arial, sans-serif; color: #3b1725; margin: 28px; }
  h1 { font-family: Georgia, serif; font-weight: 400; margin: 0 0 4px; }
  .meta { color: #806b73; font-size: 12px; margin-bottom: 18px; }
  h2 { font-size: 14px; margin: 22px 0 6px; text-transform: uppercase; letter-spacing: .06em; color: #84203f; }
  table { width: 100%; border-collapse: collapse; font-size: 11.5px; page-break-inside: auto; }
  tr { page-break-inside: avoid; }
  th, td { text-align: left; padding: 5px 8px; border-bottom: 1px solid #eee4e7; }
  th { background: #fbf3f5; }
  td.num { text-align: right; font-variant-numeric: tabular-nums; }
  .chart svg { width: 100%; height: auto; }
  .chart { margin: 6px 0 4px; }
  @media print { body { margin: 12mm; } }
</style></head><body>
<h1>Nidsscrochet analytics</h1>
<div class="meta">${escapeHtml(rangeLabel(range))} · from ${escapeHtml(new Date(data.range?.start).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }))} · generated ${escapeHtml(new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }))} (IST)</div>
${chart ? `<div class="chart">${chart}</div>` : ''}
${tables}
</body></html>`);
  win.document.close();
  win.focus();
  // Give the new document a moment to lay out before opening the print dialog.
  setTimeout(() => win.print(), 300);
  return true;
}
