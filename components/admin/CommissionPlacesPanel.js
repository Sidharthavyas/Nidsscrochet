import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarDays, Check, Eye, EyeOff, Plus, Printer, Save, Trash2, X } from 'lucide-react';
import adminStyles from '../../styles/Admin.module.css';
import styles from '../../styles/AdminCommissions.module.css';
import { commissionCardSvg } from '../../lib/commissionCard';
import { STALE_AFTER_DAYS, commissionNumber, monthLabel } from '../../lib/commissionPlaces';

// Prints the card alone, at its real size, instead of the whole dashboard.
const PRINT_CSS = `
[data-print-card] { display:none; }
@media print {
  @page { size:148mm 105mm; margin:0; }
  html, body { margin:0 !important; padding:0 !important; background:#fff !important; }
  body > *:not([data-print-card]) { display:none !important; }
  [data-print-card] { display:block; width:148mm; height:104.5mm; }
}`;

const cardImage = (booking) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(commissionCardSvg(booking))}`;

/** Monthly places for custom commissions, and the numbered card for each one. */
export default function CommissionPlacesPanel({ onMessage }) {
  const [data, setData] = useState(null);
  const [limit, setLimit] = useState('15');
  const [month, setMonth] = useState('');
  const [piece, setPiece] = useState('');
  const [busy, setBusy] = useState(false);
  const [card, setCard] = useState(null);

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
      // Keep the chosen month while it has room, otherwise move to the next open one.
      const hasRoom = (m) => m.taken < result.data.limit;
      setMonth((current) => (result.data.months.some((m) => m.key === current && hasRoom(m)) ? current : result.data.months.find(hasRoom)?.key || ''));
      if (done) {
        onMessage?.({ type: 'success', text: done });
        window.setTimeout(() => onMessage?.({ type: '', text: '' }), 3000);
      }
      return result.data;
    } catch (error) {
      onMessage?.({ type: 'error', text: error.message });
      return null;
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
  const limitNumber = Number(limit);

  const book = async (event) => {
    event.preventDefault();
    const saved = await send({ action: 'book', month, piece }, 'Booking added. One place is now taken.');
    if (!saved) return;
    setPiece('');
    setCard(saved.bookings.filter((b) => b.year === Number(month.slice(0, 4)))[0]);
  };

  const remove = (booking) => {
    if (!window.confirm(`Remove No. ${commissionNumber(booking.number)}, ${booking.piece}? Its place opens again.`)) return;
    if (card?.id === booking.id) setCard(null);
    send({ action: 'remove', id: booking.id }, 'Booking removed. The place is open again.');
  };

  return (
    <section className={adminStyles.workspacePanel}>
      <div className={adminStyles.workspaceHeader}>
        <div>
          <span className={adminStyles.sectionEyebrow}>Custom orders</span>
          <h1>Commissions</h1>
          <p>Add a booking when the customer has paid the advance. The website counts the places by itself.</p>
        </div>
        <span className={adminStyles.visibilityBadge} data-active={visible}>
          {visible ? <Eye size={14} /> : <EyeOff size={14} />} {visible ? 'On the website' : 'Not on the website'}
        </span>
      </div>

      {data.active && data.stale && (
        <div className={styles.warning} role="status">
          <span>Nothing has changed for {STALE_AFTER_DAYS} days, so the website has hidden the places.</span>
          <button type="button" className={styles.plain} disabled={busy} onClick={() => send({ action: 'confirm' }, 'Thank you. The places are showing again.')}>
            <Check size={15} /> The numbers are right
          </button>
        </div>
      )}

      <ul className={styles.months}>
        {data.months.map((m) => (
          <li key={m.key}>
            <span>{m.label}</span>
            <strong>{m.taken} <small>of {data.limit} taken</small></strong>
            <progress value={Math.min(m.taken, data.limit)} max={data.limit} aria-label={`${m.label}: ${m.taken} of ${data.limit} places taken`} />
            <em>{m.taken >= data.limit ? 'Full' : `${data.limit - m.taken} left`}</em>
          </li>
        ))}
      </ul>

      <div className={styles.columns}>
        <form className={styles.box} onSubmit={book}>
          <h2>Add a booking</h2>
          <div className={adminStyles.formGroup}>
            <label htmlFor="commissionPiece">What is the piece?</label>
            <input id="commissionPiece" value={piece} maxLength={80} required placeholder="Rose and daisy bouquet" onChange={(e) => setPiece(e.target.value)} />
            <small>This is printed on the card. Do not write the customer’s name or number here.</small>
          </div>
          <div className={adminStyles.formGroup}>
            <label htmlFor="commissionMonth">Month it will be made</label>
            <select id="commissionMonth" value={month} onChange={(e) => setMonth(e.target.value)}>
              {data.months.map((m) => <option key={m.key} value={m.key} disabled={m.taken >= data.limit}>{m.label}{m.taken >= data.limit ? ' (full)' : ''}</option>)}
            </select>
          </div>
          <button type="submit" className={adminStyles.submitBtn} disabled={busy || !month}><Plus size={15} /> Advance paid, add booking</button>
        </form>

        <form
          className={styles.box}
          onSubmit={(e) => { e.preventDefault(); send({ action: 'settings', limit: limitNumber, active: data.active }, 'Limit saved.'); }}
        >
          <h2>On the website</h2>
          <div className={adminStyles.toggleContainer}>
            <div>
              <strong>Show the places</strong>
              <span>On the homepage and the commission page.</span>
            </div>
            <button
              type="button" role="switch" aria-checked={data.active} aria-label="Show the places" disabled={busy}
              className={`${adminStyles.toggleSwitch} ${data.active ? adminStyles.active : ''}`}
              onClick={() => send({ action: 'settings', limit: data.limit, active: !data.active }, data.active ? 'Hidden from the website.' : 'Now showing on the website.')}
            >
              <span className={adminStyles.toggleKnob} />
            </button>
          </div>
          <div className={styles.preview}>
            <small>{visible ? 'Visitors see' : 'Visitors would see'}</small>
            <p><b>{data.preview.button}</b> <span>{data.preview.status}</span></p>
          </div>
          <div className={adminStyles.formGroup}>
            <label htmlFor="commissionLimit">Commissions you accept each month</label>
            <input id="commissionLimit" type="number" inputMode="numeric" min={1} max={99} required value={limit} onChange={(e) => setLimit(e.target.value)} />
          </div>
          <button type="submit" className={styles.plain} disabled={busy || limitNumber === data.limit}><Save size={15} /> Save limit</button>
        </form>
      </div>

      {card && (
        <div className={styles.card}>
          <div className={styles.cardBar}>
            <h2>Card for No. {commissionNumber(card.number)}</h2>
            <button type="button" className={styles.plain} onClick={() => window.print()}><Printer size={15} /> Print or save as PDF</button>
            <button type="button" className={styles.icon} aria-label="Close the card" onClick={() => setCard(null)}><X size={17} /></button>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={cardImage(card)} alt={`Commission card No. ${commissionNumber(card.number)}, ${card.piece}`} />
          {createPortal(
            <>
              <style data-print-style>{PRINT_CSS}</style>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={cardImage(card)} alt="" data-print-card />
            </>,
            document.body
          )}
          <p className={styles.note}>A6 size. Write who it is for, and why, by hand.</p>
        </div>
      )}

      <h2 className={styles.listHeading}>Bookings</h2>
      {data.bookings.length === 0 ? (
        <p className={styles.note}><CalendarDays size={16} /> No bookings yet. The first one will be No. 001.</p>
      ) : (
        <ul className={styles.list}>
          {data.bookings.map((b) => (
            <li key={b.id}>
              <strong>No. {commissionNumber(b.number)}</strong>
              <span>{b.piece}<small>{monthLabel(b.month)}</small></span>
              <button type="button" className={styles.plain} onClick={() => setCard(b)}>Card</button>
              <button type="button" className={styles.icon} disabled={busy} aria-label={`Remove No. ${commissionNumber(b.number)}`} onClick={() => remove(b)}><Trash2 size={16} /></button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
