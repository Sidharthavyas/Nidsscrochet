// components/admin/WhatsAppLeadsSection.js
// ---------------------------------------------------------------------------
// Overview tab: the measurement notice (which method produced which numbers)
// and the WhatsApp funnel from page views to money received. Every step shows
// its definition, data source, date basis, whether it depends on analytics
// consent, and how complete it is. Nothing here is estimated.
// ---------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowRight, Info, MessageCircle, X } from 'lucide-react';
import adminStyles from '../../styles/Admin.module.css';
import styles from '../../styles/AdminAnalytics.module.css';
import leadStyles from '../../styles/AdminLeads.module.css';

const nf = new Intl.NumberFormat('en-IN');
const num = (value) => (value === null || value === undefined ? 'Not measured' : nf.format(Math.round(value)));
const inr = (value) => (value === null || value === undefined ? 'Not measured' : `₹${nf.format(Math.round(value))}`);
const pct = (value) => (value === null || value === undefined ? 'Insufficient data' : `${value}%`);
const date = (iso) => (iso ? new Date(iso).toLocaleDateString('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' }) : '');

const GROUP_LABELS = { ai: 'AI assistants', search: 'Search', social: 'Social', direct: 'Direct', other: 'Other', unknown: 'Unknown' };

export function MeasurementNotice({ measurement }) {
  if (!measurement) return null;
  const since = measurement.newMethodSince;
  return (
    <div className={styles.errorBlock} data-tone="info" role="note">
      <Info size={16} />
      <div>
        <strong>How these numbers were measured</strong>
        <ul className={leadStyles.noticeList}>
          <li>Before {date(measurement.consentBannerLaunch)}: earlier method (no cookie banner).</li>
          <li>
            {date(measurement.consentBannerLaunch)} – {since ? date(since) : 'today'}: <strong>visitor, session and
            unique-clicker counts are overstated</strong> (visitors who declined cookies were counted once per page or tap).
            Page views and tap counts are not affected. These records have not been rewritten.
          </li>
          <li>
            {since ? `From ${date(since)}` : 'After the update goes live'}: visitors who accept analytics are measured as browsers
            and sessions; everyone else only as anonymous daily page and tap counts.
          </li>
        </ul>
        {measurement.overstatedInRange && <p>This range includes the overstated period.</p>}
        {!measurement.anonymousAvailable && <p>{measurement.anonymousUnavailableReason}</p>}
        <p>Orders and revenue are never filtered by source, country or product, and exclude orders marked as tests.</p>
      </div>
    </div>
  );
}

function TapsDrilldown({ range, onClose }) {
  const [state, setState] = useState({ loading: true, data: null, error: '' });
  useEffect(() => {
    let alive = true;
    fetch(`/api/analytics/records?range=${range}`, { cache: 'no-store' })
      .then((res) => res.json())
      .then((json) => alive && setState({ loading: false, data: json.success ? json.data : null, error: json.success ? '' : json.message }))
      .catch(() => alive && setState({ loading: false, data: null, error: 'Could not load records' }));
    return () => { alive = false; };
  }, [range]);
  const { data } = state;
  return (
    <div className={leadStyles.overlay} role="dialog" aria-modal="true" aria-label="WhatsApp taps">
      <div className={leadStyles.sheet}>
        <header className={leadStyles.sheetHeader}>
          <h2>WhatsApp taps behind the numbers</h2>
          <button type="button" className={leadStyles.iconButton} onClick={onClose} aria-label="Close"><X size={18} /></button>
        </header>
        {state.loading && <p>Loading…</p>}
        {state.error && <p className={leadStyles.error}>{state.error}</p>}
        {data && (
          <>
            <p className={leadStyles.hint}>{data.note}</p>
            <div className={leadStyles.tableWrap}>
              <table className={`${leadStyles.table} ${leadStyles.stack}`}>
                <thead><tr><th>When</th><th>Button</th><th>Page</th><th>Source (this visit / first)</th><th>Country</th><th>Lead?</th></tr></thead>
                <tbody>
                  {data.taps.length === 0 && <tr><td colSpan={6}>No individually measured taps in this range.</td></tr>}
                  {data.taps.map((tap, index) => (
                    <tr key={`${tap.createdAt}-${index}`}>
                      <td data-label="When">{new Date(tap.createdAt).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Kolkata' })}</td>
                      <td data-label="Button">{tap.cta || 'unlabelled'}</td>
                      <td data-label="Page"><code>{tap.path}</code></td>
                      <td data-label="Source (visit / first)">{tap.source}{tap.firstSource ? ` / ${tap.firstSource}` : ''} <small>{tap.method}</small></td>
                      <td data-label="Country">{tap.country || '—'}</td>
                      <td data-label="Became a lead">{tap.becameLead ? 'Yes' : tap.hasReference ? 'Not yet' : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <h3>Anonymous daily counts</h3>
            <div className={leadStyles.tableWrap}>
              <table className={`${leadStyles.table} ${leadStyles.stack}`}>
                <thead><tr><th>Day</th><th>Button</th><th>Page</th><th>Country</th><th>Taps</th></tr></thead>
                <tbody>
                  {data.anonymous.length === 0 && <tr><td colSpan={5}>None in this range.</td></tr>}
                  {data.anonymous.map((row, index) => (
                    <tr key={`${row.day}-${index}`}>
                      <td data-label="Day">{row.day}</td><td data-label="Button">{row.cta || 'unlabelled'}</td><td data-label="Page"><code>{row.path}</code></td><td data-label="Country">{row.country || '—'}</td><td data-label="Taps">{row.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function WhatsAppLeadsSection({ data, range, onOpenLeads }) {
  const [showTaps, setShowTaps] = useState(false);
  const [showDefinitions, setShowDefinitions] = useState(false);
  const wa = data?.whatsapp;
  const money = data?.money;
  if (!wa || !money) return null;
  const max = Math.max(1, ...wa.funnel.map((step) => step.value || 0));

  return (
    <section className={styles.panel} style={{ marginBottom: '1.25rem' }}>
      <div className={styles.panelTop}>
        <div>
          <span className={adminStyles.sectionEyebrow}>WhatsApp · taps to money</span>
          <h2>From website tap to money received</h2>
          <p>
            A tap is not a conversation, a conversation is not an order, and an order is not money received.
            Conversations, orders and payments come from the Leads tab, so they are only as complete as what is entered there.
          </p>
        </div>
        <span className={styles.panelIcon} data-accent="sage"><MessageCircle size={18} /></span>
      </div>

      <ol className={leadStyles.funnel}>
        {wa.funnel.map((step) => (
          <li key={step.key}>
            <div className={leadStyles.funnelLabel}>
              <span>{step.label}</span>
              <strong>{num(step.value)}</strong>
            </div>
            <div className={leadStyles.funnelBar}><span style={{ width: `${Math.max(2, ((step.value || 0) / max) * 100)}%` }} data-consent={step.consentDependent} /></div>
            {showDefinitions && (
              <p className={leadStyles.funnelDef}>
                {step.definition} <em>Source: {step.source}. Date: {step.basis}. {step.consentDependent ? 'Needs analytics consent.' : 'Not consent-dependent.'} {step.completeness}.</em>
              </p>
            )}
          </li>
        ))}
      </ol>

      <div className={leadStyles.funnelActions}>
        <button type="button" className={adminStyles.secondaryAction} onClick={() => setShowDefinitions((v) => !v)}>
          {showDefinitions ? 'Hide definitions' : 'Show definitions'}
        </button>
        <button type="button" className={adminStyles.secondaryAction} onClick={() => setShowTaps(true)}>See the taps</button>
        {onOpenLeads && (
          <button type="button" className={adminStyles.secondaryAction} onClick={onOpenLeads}>Open leads <ArrowRight size={14} /></button>
        )}
      </div>

      <div className={leadStyles.kpis}>
        {[
          ['Consented tap rate', pct(wa.rates.consentedTapRate), 'Consented browsers that tapped ÷ consented browsers'],
          ['Conversations per 100 taps', wa.rates.conversationsPerHundredTaps ?? 'Insufficient data', 'Different populations: a ratio, not a rate'],
          ['Lead → order', pct(wa.rates.leadToOrder), 'Converted leads ÷ leads (same cohort)'],
          ['Qualified → order', pct(wa.rates.qualifiedToOrder), 'Converted ÷ qualified'],
          ['Lost', pct(wa.rates.lost), 'Lost leads ÷ leads'],
          ['Days to convert', wa.leads.avgDaysToConvert ?? 'Insufficient data', 'Enquiry → converted, average'],
          ['Revenue per lead', inr(wa.leads.revenuePerLead), 'Booked value ÷ leads'],
          ['Revenue per converted lead', inr(wa.leads.revenuePerConverted), 'Booked value ÷ converted'],
        ].map(([label, value, note]) => (
          <div key={label} className={leadStyles.kpi}><span>{label}</span><strong>{value}</strong><small>{note}</small></div>
        ))}
      </div>

      <h3 className={leadStyles.subhead}>Money (this range)</h3>
      <div className={leadStyles.tableWrap}>
        <table className={`${leadStyles.table} ${leadStyles.stack}`}>
          <thead><tr><th /><th>Orders</th><th>Order value booked</th><th>Amount received</th><th>Outstanding / refunded</th></tr></thead>
          <tbody>
            <tr><td>Website checkout</td><td data-label="Orders">{num(money.website.orders)}</td><td data-label="Booked">{inr(money.website.booked)}</td><td data-label="Received">{inr(money.website.received)}</td><td data-label="Refunded">{inr(money.website.refunded)}</td></tr>
            <tr><td>WhatsApp (Leads)</td><td data-label="Orders">{num(money.whatsapp.orders)}</td><td data-label="Booked">{inr(money.whatsapp.booked)}</td><td data-label="Received">{inr(money.whatsapp.received)}</td><td data-label="Outstanding">{inr(money.whatsapp.outstanding)}</td></tr>
            <tr><td>Test orders (excluded)</td><td data-label="Orders">{num(money.testOrders.count)}</td><td data-label="Value">{inr(money.testOrders.value)}</td><td data-label="Received">—</td><td data-label="Counted in revenue">No</td></tr>
          </tbody>
        </table>
      </div>
      <p className={leadStyles.hint}>Order value is not profit. Website and WhatsApp numbers are separate; a lead linked to a website order is counted in both rows only if you record its payments in the lead.</p>

      <div className={leadStyles.twoTables}>
        <div>
          <h3 className={leadStyles.subhead}>Leads by first touch</h3>
          <SourceTable rows={wa.byFirstTouch} />
          <p className={leadStyles.hint}>Manual correction if set, else where the browser first found the site. Unknown when there was no reference code.</p>
        </div>
        <div>
          <h3 className={leadStyles.subhead}>Leads by last touch</h3>
          <SourceTable rows={wa.byLastTouch} />
          <p className={leadStyles.hint}>The source of the visit in which they tapped WhatsApp.</p>
        </div>
      </div>

      <h3 className={leadStyles.subhead}>WhatsApp buttons</h3>
      <div className={leadStyles.tableWrap}>
        <table className={`${leadStyles.table} ${leadStyles.stack}`}>
          <thead><tr><th>Button</th><th>Taps (consented)</th><th>Taps (anonymous)</th><th>Consented browsers</th><th>Leads with reference</th><th>Converted</th></tr></thead>
          <tbody>
            {wa.byButton.length === 0 && <tr><td colSpan={6}>No WhatsApp taps in this range.</td></tr>}
            {wa.byButton.map((row) => (
              <tr key={row.cta}>
                <td>{row.cta}</td><td data-label="Taps (consented)">{num(row.taps)}</td><td data-label="Taps (anonymous)">{num(row.anonymousTaps)}</td><td data-label="Consented browsers">{num(row.people)}</td><td data-label="Leads with ref">{num(row.leads)}</td><td data-label="Converted">{num(row.converted)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {wa.tapsOldMethod > 0 && (
        <p className={leadStyles.hint}><AlertTriangle size={12} /> {num(wa.tapsOldMethod)} taps in this range were recorded with the old method (button names guessed from the page).</p>
      )}

      {showTaps && <TapsDrilldown range={range} onClose={() => setShowTaps(false)} />}
    </section>
  );
}

function SourceTable({ rows }) {
  return (
    <div className={leadStyles.tableWrap}>
      <table className={`${leadStyles.table} ${leadStyles.stack}`}>
        <thead><tr><th>Source</th><th>Leads</th><th>Converted</th><th>Rate</th><th>Booked</th></tr></thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={5}>No leads in this range.</td></tr>}
          {rows.map((row) => (
            <tr key={`${row.group}|${row.name}`}>
              <td>{row.name} <small>{GROUP_LABELS[row.group] || row.group}</small></td>
              <td data-label="Leads">{num(row.leads)}</td><td data-label="Converted">{num(row.converted)}</td><td data-label="Rate">{pct(row.conversionRate)}</td><td data-label="Booked">{inr(row.bookedValue)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
