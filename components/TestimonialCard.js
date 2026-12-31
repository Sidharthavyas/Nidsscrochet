import { useState } from 'react';
import Image from 'next/image';
import { BadgeCheck, Star } from 'lucide-react';
import home from '../styles/HomePremium.module.css';
import styles from '../styles/Reviews.module.css';
import { displayText } from '../lib/testimonials';

// Long reviews are clamped to keep the grid calm; anything longer than this
// gets a "Read more" toggle.
const CLAMP_AT = 260;

function formatMonth(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

export default function TestimonialCard({ review, showDate = false, priorityImage = false, clampAt = CLAMP_AT }) {
  const [expanded, setExpanded] = useState(false);
  const name = displayText(review.name);
  const comment = displayText(review.comment);
  const isLong = comment.length > clampAt;
  const month = showDate ? formatMonth(review.createdAt) : '';

  return (
    <article className={`${home.reviewCard} ${styles.testimonialCard}`}>
      {review.photoUrl && (
        <div className={styles.cardPhoto}>
          <Image
            src={review.photoUrl}
            alt={`Photo shared by ${name} with their Nidsscrochet order`}
            fill
            sizes="(max-width: 800px) 100vw, 380px"
            className={styles.cardPhotoImage}
            priority={priorityImage}
          />
        </div>
      )}

      <div className={home.stars} role="img" aria-label={`${review.rating} out of 5 stars`}>
        {Array.from({ length: 5 }).map((_, index) => (
          <Star key={index} size={15} fill={index < review.rating ? 'currentColor' : 'none'} aria-hidden="true" />
        ))}
      </div>

      <blockquote className={styles.quoteBlock}>
        <p className={`${home.reviewQuote} ${styles.quoteText} ${isLong && !expanded ? styles.quoteClamped : ''}`}
          style={clampAt === CLAMP_AT ? undefined : { '--clamp-lines': 3 }}>
          “{comment}”
        </p>
      </blockquote>
      {isLong && (
        <button
          type="button"
          className={styles.readMore}
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? 'Show less' : 'Read more'}
        </button>
      )}

      <footer className={styles.cardFooter}>
        <p className={home.reviewName}>— {name}</p>
        <div className={styles.cardMeta}>
          {review.verifiedPurchase && (
            <span className={styles.verifiedBadge}><BadgeCheck size={14} aria-hidden="true" /> Verified purchase</span>
          )}
          {month && <time dateTime={review.createdAt} className={styles.cardDate}>{month}</time>}
        </div>
      </footer>
    </article>
  );
}
