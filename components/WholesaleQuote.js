// components/WholesaleQuote.js
// Quick quote for shops: tap what you want to stock and roughly how many, then
// WhatsApp opens with it written out. Nothing is saved or sent to our server.
// The button is a real wa.me link, so AnalyticsTracker counts it as a lead.

import { useState } from 'react';
import { MessageCircle } from 'lucide-react';
import styles from '../styles/BulkOrders.module.css';
import { WHOLESALE_PIECES, WHOLESALE_QUANTITIES, wholesaleMessage } from '../lib/bulkOrders';
import { whatsappUrl } from '../lib/contact';

export default function WholesaleQuote() {
  const [pieces, setPieces] = useState([]);
  const [quantity, setQuantity] = useState('');
  const togglePiece = (name) =>
    setPieces((prev) => (prev.includes(name) ? prev.filter((p) => p !== name) : [...prev, name]));

  return (
    <div className={styles.quoteForm}>
      <fieldset className={styles.chips}>
        <legend>What would you like to stock? Choose any.</legend>
        {WHOLESALE_PIECES.map(({ name, note }) => (
          <button key={name} type="button" className={styles.quoteChip} aria-pressed={pieces.includes(name)} onClick={() => togglePiece(name)}>
            {name} <small>{note}</small>
          </button>
        ))}
      </fieldset>
      <fieldset className={styles.chips}>
        <legend>Roughly how many?</legend>
        {WHOLESALE_QUANTITIES.map((option) => (
          <button key={option} type="button" className={styles.quoteChip} aria-pressed={quantity === option} onClick={() => setQuantity((prev) => (prev === option ? '' : option))}>
            {option}
          </button>
        ))}
      </fieldset>
      <a
        className={styles.primaryButton}
        href={whatsappUrl(wholesaleMessage({ pieces, quantity }))}
        data-cta="bulk_wholesale_quote"
        target="_blank"
        rel="noopener noreferrer"
      >
        <MessageCircle size={16} /> Get my price on WhatsApp
      </a>
      <p className={styles.smallNote}>You can skip either question. Add your shop name and city in the chat.</p>
    </div>
  );
}
