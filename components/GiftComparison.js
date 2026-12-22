// components/GiftComparison.js
// Crochet next to the usual gifts, from lib/gifts.js. A table on larger
// screens; on phones each question becomes a short list, so nothing has to
// be scrolled sideways. `short` (homepage) keeps only the three key questions.

import Link from 'next/link';
import { GIFT_COMPARISON, GIFT_COMPARISON_PATH } from '../lib/gifts';
import styles from '../styles/GiftComparison.module.css';

const SHORT_ROWS = ['How long it stays', 'Made for them', 'How soon'];

export default function GiftComparison({ short = false }) {
  const { head } = GIFT_COMPARISON;
  const rows = short ? GIFT_COMPARISON.rows.filter(([label]) => SHORT_ROWS.includes(label)) : GIFT_COMPARISON.rows;
  return (
    <>
      <table className={styles.table}>
        <thead>
          <tr>{head.map((cell, i) => (i === 0 ? <td key="corner" /> : <th key={cell} scope="col">{cell}</th>))}</tr>
        </thead>
        <tbody>
          {rows.map(([label, ...cells]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              {cells.map((cell, i) => <td key={head[i + 1]} data-gift={head[i + 1]}>{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <Link href={GIFT_COMPARISON_PATH} className={styles.link}>Read the full comparison</Link>
    </>
  );
}
