import { useCallback, useEffect, useState } from 'react';
import {
  BadgeCheck,
  Check,
  EyeOff,
  Home,
  MessageSquareHeart,
  RefreshCw,
  Star,
  Trash2,
} from 'lucide-react';
import adminStyles from '../../styles/Admin.module.css';
import styles from '../../styles/AdminTestimonials.module.css';
import { displayText, MAX_FEATURED_TESTIMONIALS } from '../../lib/testimonials';

const FILTERS = [
  { key: 'pending', label: 'Pending' },
  { key: 'approved', label: 'Live' },
  { key: 'featured', label: 'On homepage' },
  { key: 'all', label: 'All' },
];

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

async function readJson(response) {
  try {
    return await response.json();
  } catch {
    return { success: false, message: `Server returned ${response.status}` };
  }
}

/**
 * General customer reviews (the /reviews page and the homepage "Customer love"
 * section). Separate from product reviews, which are managed per product.
 */
export default function TestimonialsPanel({ onMessage }) {
  const [filter, setFilter] = useState('pending');
  const [items, setItems] = useState([]);
  const [counts, setCounts] = useState({ pending: 0, approved: 0, featured: 0, maxFeatured: MAX_FEATURED_TESTIMONIALS });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const notify = useCallback((type, text) => {
    onMessage?.({ type, text });
    if (type === 'success') window.setTimeout(() => onMessage?.({ type: '', text: '' }), 3000);
  }, [onMessage]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/testimonials/admin?status=${filter}`, { credentials: 'same-origin' });
      const data = await readJson(response);
      if (!response.ok || !data.success) throw new Error(data.message || 'Could not load reviews');
      setItems(data.data || []);
      if (data.counts) setCounts(data.counts);
    } catch (error) {
      notify('error', error.message || 'Could not load reviews');
    } finally {
      setLoading(false);
    }
  }, [filter, notify]);

  useEffect(() => { load(); }, [load]);

  const act = async (review, action) => {
    setBusyId(review._id);
    try {
      const response = await fetch('/api/testimonials/admin', {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: review._id, action }),
      });
      const data = await readJson(response);
      if (!response.ok || !data.success) throw new Error(data.message || 'Update failed');
      if (data.counts) setCounts(data.counts);
      const labels = {
        approve: 'Review approved — it’s now live on /reviews.',
        unapprove: 'Review hidden from the site.',
        feature: 'Review added to the homepage.',
        unfeature: 'Review removed from the homepage.',
      };
      notify('success', labels[action]);
      await load();
    } catch (error) {
      notify('error', error.message || 'Update failed');
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (review) => {
    if (!window.confirm(`Delete the review from ${displayText(review.name)}? This can’t be undone.`)) return;
    setBusyId(review._id);
    try {
      const response = await fetch(`/api/testimonials/admin?id=${encodeURIComponent(review._id)}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      });
      const data = await readJson(response);
      if (!response.ok || !data.success) throw new Error(data.message || 'Delete failed');
      if (data.counts) setCounts(data.counts);
      setItems((current) => current.filter((item) => item._id !== review._id));
      notify('success', 'Review deleted.');
    } catch (error) {
      notify('error', error.message || 'Delete failed');
    } finally {
      setBusyId(null);
    }
  };

  const featuredFull = counts.featured >= (counts.maxFeatured || MAX_FEATURED_TESTIMONIALS);
  const countFor = (key) => (key === 'pending' ? counts.pending : key === 'approved' ? counts.approved : key === 'featured' ? counts.featured : null);

  return (
    <section className={adminStyles.workspacePanel}>
      <div className={adminStyles.workspaceHeader}>
        <div>
          <span className={adminStyles.sectionEyebrow}>Customer love</span>
          <h1>Customer reviews</h1>
          <p>General reviews about the Nidsscrochet experience, shown on /reviews. Product reviews stay on each product page.</p>
        </div>
        <button type="button" onClick={load} className={adminStyles.secondaryAction} disabled={loading}>
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      <div className={styles.slotNote} data-full={featuredFull}>
        <Home size={16} aria-hidden="true" />
        <span>
          Homepage: <strong>{counts.featured} of {counts.maxFeatured || MAX_FEATURED_TESTIMONIALS}</strong> featured slots used.
          {featuredFull ? ' Remove one to feature another.' : ' Feature your strongest live reviews.'}
        </span>
      </div>

      <div className={adminStyles.filterScroller} role="group" aria-label="Filter reviews by status">
        {FILTERS.map((item) => {
          const count = countFor(item.key);
          return (
            <button
              key={item.key}
              type="button"
              aria-pressed={filter === item.key}
              className={`${adminStyles.filterButton} ${filter === item.key ? adminStyles.active : ''}`}
              onClick={() => setFilter(item.key)}
            >
              {item.label}{count !== null ? ` (${count})` : ''}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className={adminStyles.loading}><span className={adminStyles.loadingSpinner} /> Loading reviews…</div>
      ) : items.length === 0 ? (
        <div className={adminStyles.emptyState}>
          <MessageSquareHeart size={24} />
          <p>
            {filter === 'pending'
              ? 'No reviews waiting. Share nidsscrochet.in/reviews with customers after their order arrives.'
              : filter === 'featured'
                ? 'Nothing on the homepage yet. Feature a live review to show it there.'
                : 'No reviews here yet.'}
          </p>
        </div>
      ) : (
        <div className={styles.list}>
          {items.map((review) => {
            const busy = busyId === review._id;
            const state = review.featured ? 'featured' : review.approved ? 'live' : 'pending';
            return (
              <article key={review._id} className={styles.card} data-state={state} aria-busy={busy}>
                <div className={styles.cardTop}>
                  <div className={styles.identity}>
                    <strong>{displayText(review.name)}</strong>
                    <span className={styles.stars} aria-label={`${review.rating} out of 5 stars`}>
                      {Array.from({ length: 5 }).map((_, index) => (
                        <Star key={index} size={13} fill={index < review.rating ? 'currentColor' : 'none'} aria-hidden="true" />
                      ))}
                    </span>
                  </div>
                  <span className={styles.statePill} data-state={state}>
                    {state === 'featured' ? 'On homepage' : state === 'live' ? 'Live' : 'Pending'}
                  </span>
                </div>

                <div className={styles.body}>
                  {review.photoUrl && (
                    <a href={review.photoUrl} target="_blank" rel="noopener noreferrer" className={styles.photo} aria-label="Open customer photo in a new tab">
                      <img src={review.photoUrl} alt={`Photo from ${displayText(review.name)}`} loading="lazy" />
                    </a>
                  )}
                  <p className={styles.comment}>{displayText(review.comment)}</p>
                </div>

                <div className={styles.meta}>
                  {review.verifiedPurchase ? (
                    <span className={styles.verified}>
                      <BadgeCheck size={13} aria-hidden="true" /> Verified purchase{review.verifiedOrderId ? ` · ${review.verifiedOrderId}` : ' · signed-in customer'}
                    </span>
                  ) : (
                    <span className={styles.unverified}>Not verified</span>
                  )}
                  {review.signedIn && <span className={styles.metaItem}>Signed in</span>}
                  <span className={styles.metaItem}>Submitted {formatDate(review.createdAt)}</span>
                </div>

                <div className={styles.actions}>
                  {!review.approved && (
                    <button type="button" className={styles.primary} onClick={() => act(review, 'approve')} disabled={busy}>
                      <Check size={14} /> Approve
                    </button>
                  )}
                  {review.approved && !review.featured && (
                    <button
                      type="button"
                      className={styles.primary}
                      onClick={() => act(review, 'feature')}
                      disabled={busy || featuredFull}
                      title={featuredFull ? 'All homepage slots are in use' : undefined}
                    >
                      <Home size={14} /> Feature on homepage
                    </button>
                  )}
                  {review.featured && (
                    <button type="button" className={styles.secondary} onClick={() => act(review, 'unfeature')} disabled={busy}>
                      <Home size={14} /> Remove from homepage
                    </button>
                  )}
                  {review.approved && (
                    <button type="button" className={styles.secondary} onClick={() => act(review, 'unapprove')} disabled={busy}>
                      <EyeOff size={14} /> Hide
                    </button>
                  )}
                  <button type="button" className={styles.danger} onClick={() => remove(review)} disabled={busy}>
                    <Trash2 size={14} /> {review.approved ? 'Delete' : 'Reject'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
