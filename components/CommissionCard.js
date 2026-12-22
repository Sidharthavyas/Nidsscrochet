// components/CommissionCard.js
// Invitation that sits inside a product grid, for visitors who like the work
// but not one exact piece. Same width as a product card; `fillRow` lets it take
// the whole row on phones when it would otherwise sit alone.

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import styles from '../styles/Commission.module.css';
import { COMMISSION_PATH } from '../lib/commission';

export default function CommissionCard({ cta, fillRow = false }) {
  return (
    <Link href={COMMISSION_PATH} className={styles.gridCard} data-fill={fillRow || undefined} data-cta={cta}>
      <span className={styles.gridCardKicker}>By commission</span>
      <strong>Have something else in mind?</strong>
      <span className={styles.gridCardText}>Your colours, your idea, made for one person.</span>
      <span className={styles.gridCardLink}>Commission a piece <ArrowRight size={14} /></span>
    </Link>
  );
}
