// components/GiftComparison.js
// Crochet next to the usual gifts, from lib/gifts.js. A table on larger
// screens; on phones each question becomes a short list, so nothing has to
// be scrolled sideways.

import Link from 'next/link';
import { GIFT_COMPARISON, GIFT_COMPARISON_PATH } from '../lib/gifts';
import styles from '../styles/GiftComparison.module.css';

export default function GiftComparison() {
  const { head, rows } = GIFT_COMPARISON;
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
