import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Eye, EyeOff, Minus, Plus, Printer } from 'lucide-react';
import adminStyles from '../../styles/Admin.module.css';
import styles from '../../styles/AdminCommissions.module.css';
import { commissionCardSvg } from '../../lib/commissionCard';
import { MAX_LIMIT, STALE_AFTER_DAYS, commissionNumber, publicPlaces } from '../../lib/commissionPlaces';

// Prints the card alone, at its real size, instead of the whole dashboard.
const PRINT_CSS = `
[data-print-card] { display:none; }
@media print {
  @page { size:148mm 105mm; margin:0; }
  html, body { margin:0 !important; padding:0 !important; background:#fff !important; }
  body > *:not([data-print-card]) { display:none !important; }
  [data-print-card] { display:block; width:148mm; height:104.5mm; }
}`;

const clamp = (value) => String(Math.min(MAX_LIMIT, Math.max(0, value)));

/** How many custom commissions are booked each month, typed in by the owner. */
export default function CommissionPlacesPanel({ onMessage }) {
  const [data, setData] = useState(null);
  const [limit, setLimit] = useState('');
  const [taken, setTaken] = useState({});
  const [busy, setBusy] = useState(false);

  const send = useCallback(async (body, done) => {
    setBusy(true);
    try {
      const response = await fetch('/api/admin/commission-places', body && {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success) throw new Error(result.message || 'Could not save. Please try again.');
      setData(result.data);
      setLimit(String(result.data.limit));
      setTaken(Object.fromEntries(result.data.months.map((m) => [m.key, String(m.taken)])));
      if (done) {
        onMessage?.({ type: 'success', text: done });
        window.setTimeout(() => onMessage?.({ type: '', text: '' }), 3000);
      }
    } catch (error) {
      onMessage?.({ type: 'error', text: error.message });
    } finally {
      setBusy(false);
    }
  }, [onMessage]);

  useEffect(() => { send(); }, [send]);

  if (!data) {
    return (
      <section className={adminStyles.workspacePanel}>
        <p className={styles.note}>{busy ? 'Loading commissions…' : 'Could not load commissions.'}</p>
        {!busy && <button type="button" className={styles.plain} onClick={() => send()}>Try again</button>}
      </section>
    );
  }

  const visible = data.active && !data.stale;
  // Follows what is typed, before it is saved.
  const preview = publicPlaces({
    active: true,
    limit: Number(limit) || data.limit,
    checkedAt: new Date(),
    taken: Object.entries(taken).map(([month, count]) => ({ month, count: Number(count) })),
  });
  // The switch saves whatever is typed too, so no change is ever lost.
  const save = (active, done) => send({
    active,
    limit: Number(limit),
    taken: Object.fromEntries(Object.entries(taken).map(([key, value]) => [key, Number(value)])),
  }, done);

  return (
    <section className={adminStyles.workspacePanel}>
      <div className={adminStyles.workspaceHeader}>
        <div>
          <span className={adminStyles.sectionEyebrow}>Custom orders</span>
          <h1>Commissions</h1>
          <p>Type how many custom orders are booked for each month, then save.</p>
        </div>
        <span className={adminStyles.visibilityBadge} data-active={visible}>
          {visible ? <Eye size={14} /> : <EyeOff size={14} />} {visible ? 'On the website' : 'Not on the website'}
        </span>
      </div>

      {data.active && data.stale && (
        <p className={styles.warning} role="status">
          Not saved for {STALE_AFTER_DAYS} days, so the website has hidden the places. Check the numbers and press Save to show them again.
        </p>
      )}

      <form onSubmit={(event) => { event.preventDefault(); save(data.active, 'Saved.'); }}>
        <ul className={styles.months}>
          {data.months.map((m) => {
            const set = (value) => setTaken((current) => ({ ...current, [m.key]: value }));
            const count = Number(taken[m.key]);
            const left = Number(limit) - count;
            return (
              <li key={m.key}>
                <label htmlFor={`taken-${m.key}`}>{m.label}</label>
                <div className={styles.stepper}>
                  <button type="button" className={styles.icon} aria-label={`One fewer in ${m.label}`} disabled={count <= 0} onClick={() => set(clamp(count - 1))}><Minus size={17} /></button>
                  <input id={`taken-${m.key}`} type="number" inputMode="numeric" min={0} max={MAX_LIMIT} required value={taken[m.key]} onFocus={(e) => e.target.select()} onChange={(e) => set(e.target.value)} />
                  <button type="button" className={styles.icon} aria-label={`One more in ${m.label}`} disabled={count >= MAX_LIMIT} onClick={() => set(clamp(count + 1))}><Plus size={17} /></button>
                </div>
                <em>{left > 0 ? `booked, ${left} left` : 'booked, full'}</em>
              </li>
            );
          })}
        </ul>

        <div className={styles.box}>
          <div className={styles.limit}>
            <label htmlFor="commissionLimit">Most you accept in a month</label>
            <input id="commissionLimit" type="number" inputMode="numeric" min={1} max={MAX_LIMIT} required value={limit} onChange={(e) => setLimit(e.target.value)} />
          </div>
          <div className={adminStyles.toggleContainer}>
            <div>
              <strong>Show the places</strong>
              <span>On the homepage and the commission page.</span>
            </div>
            <button
              type="button" role="switch" aria-checked={data.active} aria-label="Show the places" disabled={busy}
              className={`${adminStyles.toggleSwitch} ${data.active ? adminStyles.active : ''}`}
              onClick={(event) => event.currentTarget.form.reportValidity() && save(!data.active, data.active ? 'Hidden from the website.' : 'Now showing on the website.')}
            >
              <span className={adminStyles.toggleKnob} />
            </button>
          </div>
          <div className={styles.preview}>
            <small>What visitors will see</small>
            <p><b>{preview.button}</b> <span>{preview.status}</span></p>
          </div>
          <button type="submit" className={adminStyles.submitBtn} disabled={busy}><Check size={15} /> {busy ? 'Saving…' : 'Save'}</button>
        </div>
      </form>

      <PrintCard month={data.months[0].key} />
    </section>
  );
}

/** Prints a numbered card for the box. Nothing typed here is saved. */
function PrintCard({ month }) {
  const [number, setNumber] = useState('1');
  const [piece, setPiece] = useState('');
  const ready = piece.trim() && Number(number) > 0;
  const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(commissionCardSvg({ number: Number(number), year: Number(month.slice(0, 4)), month, piece: piece.trim() }))}`;

  return (
    <details className={styles.card}>
      <summary>Print a numbered card for the box</summary>
      <form className={styles.cardForm} onSubmit={(event) => { event.preventDefault(); window.print(); }}>
        <div className={adminStyles.formGroup}>
          <label htmlFor="cardNumber">Number</label>
          <input id="cardNumber" type="number" inputMode="numeric" min={1} max={9999} required value={number} onChange={(e) => setNumber(e.target.value)} />
        </div>
        <div className={adminStyles.formGroup}>
          <label htmlFor="cardPiece">Piece</label>
          <input id="cardPiece" value={piece} maxLength={80} required placeholder="Rose and daisy bouquet" onChange={(e) => setPiece(e.target.value)} />
        </div>
        <button type="submit" className={styles.plain}><Printer size={15} /> Print or save as PDF</button>
      </form>
      {ready && (
        <>
          <img src={src} alt={`Commission card No. ${commissionNumber(number)}, ${piece}`} />
          <p className={styles.note}>A6 size. Write who it is for, and why, by hand.</p>
          {createPortal(
            <>
              <style>{PRINT_CSS}</style>
              <img src={src} alt="" data-print-card />
            </>,
            document.body
          )}
        </>
      )}
    </details>
  );
}
