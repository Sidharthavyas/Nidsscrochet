// components/admin/WhatsAppTapsSection.js
// ---------------------------------------------------------------------------
// Overview tab: the measurement notice (which method produced which numbers)
// and WhatsApp taps — from page views to taps, by button, with the records
// behind them. Every step shows its definition, data source, date basis,
// whether it depends on analytics consent, and how complete it is.
// Conversations and orders agreed on WhatsApp are not visible to the website,
// so they are not shown here. Nothing is estimated.
// ---------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { AlertTriangle, Info, MessageCircle, X } from 'lucide-react';
import adminStyles from '../../styles/Admin.module.css';
import styles from '../../styles/AdminAnalytics.module.css';
import waStyles from '../../styles/AdminWhatsApp.module.css';

const nf = new Intl.NumberFormat('en-IN');
const num = (value) => (value === null || value === undefined ? 'Not measured' : nf.format(Math.round(value)));
const inr = (value) => (value === null || value === undefined ? 'Not measured' : `₹${nf.format(Math.round(value))}`);
const pct = (value) => (value === null || value === undefined ? 'Insufficient data' : `${value}%`);
const date = (iso) => (iso ? new Date(iso).toLocaleDateString('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' }) : '');

export function MeasurementNotice({ measurement }) {
  if (!measurement) return null;
  const since = measurement.newMethodSince;
  return (
    <div className={styles.errorBlock} data-tone="info" role="note">
      <Info size={16} />
      <div>
        <strong>How these numbers were measured</strong>
        <ul className={waStyles.noticeList}>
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
    <div className={waStyles.overlay} role="dialog" aria-modal="true" aria-label="WhatsApp taps">
      <div className={waStyles.sheet}>
        <header className={waStyles.sheetHeader}>
          <h2>WhatsApp taps behind the numbers</h2>
          <button type="button" className={waStyles.iconButton} onClick={onClose} aria-label="Close"><X size={18} /></button>
        </header>
        {state.loading && <p>Loading…</p>}
        {state.error && <p className={waStyles.error}>{state.error}</p>}
        {data && (
          <>
            <p className={waStyles.hint}>{data.note}</p>
            <div className={waStyles.tableWrap}>
              <table className={`${waStyles.table} ${waStyles.stack}`}>
                <thead><tr><th>When</th><th>Button</th><th>Page</th><th>Source (this visit / first)</th><th>Country</th></tr></thead>
                <tbody>
                  {data.taps.length === 0 && <tr><td colSpan={5}>No individually measured taps in this range.</td></tr>}
                  {data.taps.map((tap, index) => (
                    <tr key={`${tap.createdAt}-${index}`}>
                      <td data-label="When">{new Date(tap.createdAt).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Kolkata' })}</td>
                      <td data-label="Button">{tap.cta || 'unlabelled'}</td>
                      <td data-label="Page"><code>{tap.path}</code></td>
                      <td data-label="Source (visit / first)">{tap.source}{tap.firstSource ? ` / ${tap.firstSource}` : ''} <small>{tap.method}</small></td>
                      <td data-label="Country">{tap.country || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <h3>Anonymous daily counts</h3>
            <div className={waStyles.tableWrap}>
              <table className={`${waStyles.table} ${waStyles.stack}`}>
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

export default function WhatsAppTapsSection({ data, range }) {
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
          <span className={adminStyles.sectionEyebrow}>WhatsApp · taps</span>
          <h2>From page views to WhatsApp taps</h2>
          <p>
            A tap opens WhatsApp; it does not mean a message was sent. Chats, prices and orders agreed on WhatsApp
            are not visible to the website.
          </p>
        </div>
        <span className={styles.panelIcon} data-accent="sage"><MessageCircle size={18} /></span>
      </div>

      <ol className={waStyles.funnel}>
        {wa.funnel.map((step) => (
          <li key={step.key}>
            <div className={waStyles.funnelLabel}>
              <span>{step.label}</span>
              <strong>{num(step.value)}</strong>
            </div>
            <div className={waStyles.funnelBar}><span style={{ width: `${Math.max(2, ((step.value || 0) / max) * 100)}%` }} data-consent={step.consentDependent} /></div>
            {showDefinitions && (
              <p className={waStyles.funnelDef}>
                {step.definition} <em>Source: {step.source}. Date: {step.basis}. {step.consentDependent ? 'Needs analytics consent.' : 'Not consent-dependent.'} {step.completeness}.</em>
              </p>
            )}
          </li>
        ))}
      </ol>

      <div className={waStyles.funnelActions}>
        <button type="button" className={adminStyles.secondaryAction} onClick={() => setShowDefinitions((v) => !v)}>
          {showDefinitions ? 'Hide definitions' : 'Show definitions'}
        </button>
        <button type="button" className={adminStyles.secondaryAction} onClick={() => setShowTaps(true)}>See the taps</button>
      </div>

      <div className={waStyles.kpis}>
        {[
          ['Consented tap rate', pct(wa.rates.consentedTapRate), 'Consented browsers that tapped ÷ consented browsers'],
          ['Taps from consented visitors', num(wa.tapsConsented), 'Recorded one by one'],
          ['Taps from everyone else', num(wa.tapsAnonymous), 'Anonymous daily counts'],
        ].map(([label, value, note]) => (
          <div key={label} className={waStyles.kpi}><span>{label}</span><strong>{value}</strong><small>{note}</small></div>
        ))}
      </div>

      <h3 className={waStyles.subhead}>WhatsApp buttons</h3>
      <div className={waStyles.tableWrap}>
        <table className={`${waStyles.table} ${waStyles.stack}`}>
          <thead><tr><th>Button</th><th>Taps (consented)</th><th>Taps (anonymous)</th><th>Consented browsers</th></tr></thead>
          <tbody>
            {wa.byButton.length === 0 && <tr><td colSpan={4}>No WhatsApp taps in this range.</td></tr>}
            {wa.byButton.map((row) => (
              <tr key={row.cta}>
                <td>{row.cta}</td><td data-label="Taps (consented)">{num(row.taps)}</td><td data-label="Taps (anonymous)">{num(row.anonymousTaps)}</td><td data-label="Consented browsers">{num(row.people)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {wa.tapsOldMethod > 0 && (
        <p className={waStyles.hint}><AlertTriangle size={12} /> {num(wa.tapsOldMethod)} taps in this range were recorded with the old method (button names guessed from the page).</p>
      )}

      <h3 className={waStyles.subhead}>Website orders (this range)</h3>
      <div className={waStyles.tableWrap}>
        <table className={`${waStyles.table} ${waStyles.stack}`}>
          <thead><tr><th /><th>Orders</th><th>Order value booked</th><th>Amount received</th><th>Refunded</th></tr></thead>
          <tbody>
            <tr><td>Website checkout</td><td data-label="Orders">{num(money.website.orders)}</td><td data-label="Booked">{inr(money.website.booked)}</td><td data-label="Received">{inr(money.website.received)}</td><td data-label="Refunded">{inr(money.website.refunded)}</td></tr>
            <tr><td>Test orders (excluded)</td><td data-label="Orders">{num(money.testOrders.count)}</td><td data-label="Value">{inr(money.testOrders.value)}</td><td data-label="Received">—</td><td data-label="Counted in revenue">No</td></tr>
          </tbody>
        </table>
      </div>
      <p className={waStyles.hint}>Order value is not profit. WhatsApp sales are not included because the website cannot see them.</p>

      {showTaps && <TapsDrilldown range={range} onClose={() => setShowTaps(false)} />}
    </section>
  );
}
