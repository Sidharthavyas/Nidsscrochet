// components/CommissionForm.js
// Three optional taps, then WhatsApp opens with them written out. No typing and
// nothing saved or sent to our server (see lib/commission.js). The submit
// control is a real wa.me link, so AnalyticsTracker counts it like every other
// WhatsApp tap.

import { useState } from 'react';
import { MessageCircle, X } from 'lucide-react';
import styles from '../styles/Commission.module.css';
import { PIECE_TYPES, RECIPIENTS, TIMINGS, commissionUrl } from '../lib/commission';

const QUESTIONS = [
  { key: 'type', label: 'What would you like made?', options: PIECE_TYPES },
  { key: 'recipient', label: 'Who is it for?', options: RECIPIENTS },
  { key: 'timing', label: 'When do you need it?', options: TIMINGS },
];

export default function CommissionForm({ piece = '', onClearPiece }) {
  const [answers, setAnswers] = useState({});
  // Tapping the chosen answer again clears it.
  const toggle = (key, value) => setAnswers((prev) => ({ ...prev, [key]: prev[key] === value ? '' : value }));

  return (
    <div className={styles.form}>
      {piece && (
        <p className={styles.inspired}>
          <span>Inspired by <strong>{piece}</strong></span>
          <button type="button" onClick={onClearPiece} aria-label="Remove this piece from the brief"><X size={15} /></button>
        </p>
      )}

      {QUESTIONS.map(({ key, label, options }) => (
        <fieldset key={key} className={styles.types}>
          <legend>{label}</legend>
          <div>
            {options.map((option) => (
              <button
                key={option}
                type="button"
                className={styles.chip}
                aria-pressed={answers[key] === option}
                onClick={() => toggle(key, option)}
              >
                {option}
              </button>
            ))}
          </div>
        </fieldset>
      ))}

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
        <strong>Nothing to pay until you approve the design and price.</strong> Not sure yet? Skip any of these and send us a photo or a voice note.
      </p>
    </div>
  );
}
