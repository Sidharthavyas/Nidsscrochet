// components/CommissionForm.js
// Short brief that opens WhatsApp with the message already written. Nothing is
// saved or sent to our server (see lib/commission.js). The submit control is a
// real wa.me link, so AnalyticsTracker counts it like every other WhatsApp tap.

import { useState } from 'react';
import { MessageCircle, X } from 'lucide-react';
import styles from '../styles/Commission.module.css';
import { BUDGETS, PIECE_TYPES, commissionUrl } from '../lib/commission';

const EMPTY = { type: '', occasion: '', details: '', date: '', city: '', budget: '' };

export default function CommissionForm({ piece = '', onClearPiece }) {
  const [answers, setAnswers] = useState(EMPTY);
  const set = (key) => (event) => setAnswers((prev) => ({ ...prev, [key]: event.target.value }));
  const toggleType = (type) => setAnswers((prev) => ({ ...prev, type: prev.type === type ? '' : type }));

  return (
    <div className={styles.form}>
      {piece && (
        <p className={styles.inspired}>
          <span>Inspired by <strong>{piece}</strong></span>
          <button type="button" onClick={onClearPiece} aria-label="Remove this piece from the brief"><X size={15} /></button>
        </p>
      )}

      <fieldset className={styles.types}>
        <legend>What would you like made?</legend>
        <div>
          {PIECE_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              className={styles.chip}
              aria-pressed={answers.type === type}
              onClick={() => toggleType(type)}
            >
              {type}
            </button>
          ))}
        </div>
      </fieldset>

      <label className={styles.formField}>
        <span>Who is it for, and what is the occasion?</span>
        <input type="text" value={answers.occasion} onChange={set('occasion')} maxLength={120} placeholder="My parents, 30th anniversary" />
      </label>

      <label className={styles.formField}>
        <span>Your idea</span>
        <textarea rows={3} value={answers.details} onChange={set('details')} maxLength={600} placeholder="Colours, flowers, a character, a memory…" />
      </label>

      <div className={styles.formRow}>
        <label className={styles.formField}>
          <span>Needed by</span>
          <input type="date" value={answers.date} onChange={set('date')} />
        </label>
        <label className={styles.formField}>
          <span>Delivery city</span>
          <input type="text" value={answers.city} onChange={set('city')} maxLength={80} placeholder="Mumbai" />
        </label>
      </div>

      <label className={styles.formField}>
        <span>Budget <em>(optional)</em></span>
        <select value={answers.budget} onChange={set('budget')}>
          <option value="">Please guide me</option>
          {BUDGETS.map((budget) => <option key={budget}>{budget}</option>)}
        </select>
      </label>

      <a
        href={commissionUrl({ ...answers, piece })}
        data-cta="commission_form"
        target="_blank"
        rel="noopener noreferrer"
        className={styles.submit}
      >
        Continue on WhatsApp <MessageCircle size={17} />
      </a>
      <p className={styles.formNote}>
        WhatsApp opens with your brief written out. You can edit it and add photos before you send. Nothing you type here is saved on this website.
      </p>
    </div>
  );
}
