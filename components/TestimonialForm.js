import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useUser } from '@clerk/nextjs';
import imageCompression from 'browser-image-compression';
import { BadgeCheck, Check, ImagePlus, Star, X } from 'lucide-react';
import home from '../styles/HomePremium.module.css';
import styles from '../styles/Reviews.module.css';
import { TESTIMONIAL_LIMITS } from '../lib/testimonials';

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_SOURCE_BYTES = 25 * 1024 * 1024;
const COMPRESSION_SKIP_BYTES = 350 * 1024;
const RATING_WORDS = ['', 'Not great', 'Okay', 'Good', 'Lovely', 'Absolutely loved it'];

// Phone photos are often 3–8 MB. Shrinking them in the browser keeps the upload
// quick on mobile data and well under the server's 3.5 MB limit. Same settings
// the admin product uploader uses.
async function preparePhoto(file) {
  if (file.size <= COMPRESSION_SKIP_BYTES) return file;
  try {
    const blob = await imageCompression(file, {
      maxSizeMB: 0.6,
      maxWidthOrHeight: 1400,
      useWebWorker: false, // the site CSP blocks the worker's CDN import
      initialQuality: 0.82,
    });
    const named = new File([blob], file.name || 'photo.jpg', { type: blob.type || file.type || 'image/jpeg' });
    return named.size > 0 && named.size < file.size ? named : file;
  } catch {
    return file;
  }
}

async function readJson(response) {
  const raw = await response.text();
  try {
    return JSON.parse(raw);
  } catch {
    if (response.status === 413) return { success: false, message: 'That photo is too large. Please use one under 3.5 MB.' };
    return { success: false, message: 'Something went wrong while sending your review. Please try again.' };
  }
}

export default function TestimonialForm() {
  const { isSignedIn, user } = useUser();
  const [name, setName] = useState('');
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState('');
  const [orderId, setOrderId] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState(''); // honeypot
  const [photo, setPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [preparingPhoto, setPreparingPhoto] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);
  const startedAt = useRef(Date.now());
  const fileInput = useRef(null);
  const errorRef = useRef(null);
  const doneRef = useRef(null);

  // Signed-in customers get their first name filled in; they can still edit it.
  useEffect(() => {
    if (isSignedIn && user?.firstName) setName((current) => current || user.firstName);
  }, [isSignedIn, user?.firstName]);

  useEffect(() => () => { if (photoPreview) URL.revokeObjectURL(photoPreview); }, [photoPreview]);
  useEffect(() => { if (error) errorRef.current?.focus(); }, [error]);
  useEffect(() => { if (done) doneRef.current?.focus(); }, [done]);

  const clearPhoto = () => {
    setPhoto(null);
    setPhotoPreview('');
    if (fileInput.current) fileInput.current.value = '';
  };

  const handlePhoto = async (event) => {
    const file = event.target.files?.[0];
    setError('');
    if (!file) return;
    if (!ACCEPTED_TYPES.includes(file.type)) {
      clearPhoto();
      setError('Photos must be JPG, PNG or WebP images.');
      return;
    }
    if (file.size > MAX_SOURCE_BYTES) {
      clearPhoto();
      setError('That photo is too large. Please choose a smaller one.');
      return;
    }
    setPreparingPhoto(true);
    const prepared = await preparePhoto(file);
    setPreparingPhoto(false);
    if (prepared.size > TESTIMONIAL_LIMITS.photoMaxBytes) {
      clearPhoto();
      setError('That photo is too large. Please use one under 3.5 MB.');
      return;
    }
    setPhoto(prepared);
    setPhotoPreview(URL.createObjectURL(prepared));
  };

  const validate = () => {
    if (!name.trim()) return 'Please add your name.';
    if (!rating) return 'Please choose a star rating.';
    if (comment.trim().length < TESTIMONIAL_LIMITS.commentMin) return `Please write at least ${TESTIMONIAL_LIMITS.commentMin} characters about your experience.`;
    if ((orderId.trim() && !email.trim()) || (!orderId.trim() && email.trim())) {
      return 'To verify your order, enter both the order number and the email you used at checkout — or leave both blank.';
    }
    return '';
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting || preparingPhoto) return;
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }

    setSubmitting(true);
    setError('');
    const body = new FormData();
    body.append('name', name.trim());
    body.append('rating', String(rating));
    body.append('comment', comment.trim());
    body.append('orderId', orderId.trim());
    body.append('email', email.trim());
    body.append('website', website);
    body.append('startedAt', String(startedAt.current));
    if (photo) body.append('photo', photo, photo.name || 'photo.jpg');

    try {
      const response = await fetch('/api/testimonials', { method: 'POST', body, credentials: 'same-origin' });
      const data = await readJson(response);
      if (!response.ok || !data.success) throw new Error(data.message || 'Your review could not be sent. Please try again.');
      setDone({ name: name.trim(), verified: Boolean(data.verifiedPurchase) });
    } catch (submitError) {
      setError(submitError.message || 'Your review could not be sent. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <div className={styles.formCard} role="status" aria-live="polite">
        <div className={styles.thanks} tabIndex={-1} ref={doneRef}>
          <span className={styles.thanksMark} aria-hidden="true">♡</span>
          <h3>Thank you, {done.name}.</h3>
          <p>Your words mean more than you know. Nidhi reads every review, and yours will appear here once it’s approved.</p>
          {done.verified && <p className={styles.thanksVerified}><BadgeCheck size={15} aria-hidden="true" /> Your order was verified.</p>}
        </div>
      </div>
    );
  }

  const shownRating = hoverRating || rating;
  const remaining = TESTIMONIAL_LIMITS.commentMax - comment.length;

  return (
    <form className={styles.formCard} onSubmit={handleSubmit} noValidate aria-describedby="review-form-note">
      <div className={styles.field}>
        <label htmlFor="review-name">Your name</label>
        <input
          id="review-name"
          name="name"
          type="text"
          autoComplete="given-name"
          maxLength={TESTIMONIAL_LIMITS.nameMax}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="e.g. Ananya"
          required
        />
        <span className={styles.fieldHint}>This is shown with your review.</span>
      </div>

      <fieldset className={styles.ratingField}>
        <legend>Your rating</legend>
        <div className={styles.ratingStars} onMouseLeave={() => setHoverRating(0)}>
          {[1, 2, 3, 4, 5].map((value) => (
            <label
              key={value}
              className={`${styles.ratingStar} ${value <= shownRating ? styles.ratingStarOn : ''}`}
              onMouseEnter={() => setHoverRating(value)}
            >
              <input
                type="radio"
                name="rating"
                value={value}
                checked={rating === value}
                onChange={() => setRating(value)}
                className={styles.visuallyHidden}
              />
              <Star size={30} fill={value <= shownRating ? 'currentColor' : 'none'} aria-hidden="true" />
              <span className={styles.visuallyHidden}>{value} star{value > 1 ? 's' : ''}</span>
            </label>
          ))}
          <span className={styles.ratingWord} aria-hidden="true">{RATING_WORDS[shownRating]}</span>
        </div>
      </fieldset>

      <div className={styles.field}>
        <label htmlFor="review-comment">Your review</label>
        <textarea
          id="review-comment"
          name="comment"
          rows={5}
          maxLength={TESTIMONIAL_LIMITS.commentMax}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          placeholder="How did your piece feel when it arrived? Was it the right gift?"
          aria-describedby="review-comment-count"
          required
        />
        <span id="review-comment-count" className={styles.fieldHint}>
          {remaining < 150 ? `${remaining} characters left` : `Up to ${TESTIMONIAL_LIMITS.commentMax} characters`}
        </span>
      </div>

      <div className={styles.field}>
        <span className={styles.fieldLabel} id="review-photo-label">Photo <span className={styles.optional}>(optional)</span></span>
        {photoPreview ? (
          <div className={styles.photoPreview}>
            <img src={photoPreview} alt="Preview of the photo you chose" />
            <button type="button" onClick={clearPhoto} className={styles.photoRemove} aria-label="Remove photo">
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        ) : (
          <label className={styles.photoPicker}>
            <input
              ref={fileInput}
              type="file"
              name="photo"
              accept={ACCEPTED_TYPES.join(',')}
              onChange={handlePhoto}
              className={styles.visuallyHidden}
              aria-labelledby="review-photo-label"
            />
            <ImagePlus size={20} aria-hidden="true" />
            <span>{preparingPhoto ? 'Preparing photo…' : 'Add a photo of your piece'}</span>
          </label>
        )}
      </div>

      <details className={styles.verifyDetails}>
        <summary>
          <BadgeCheck size={16} aria-hidden="true" />
          <span>Add your order number for a <strong>Verified purchase</strong> badge <span className={styles.optional}>(optional)</span></span>
        </summary>
        <div className={styles.verifyFields}>
          <div className={styles.field}>
            <label htmlFor="review-order">Order number</label>
            <input
              id="review-order"
              name="orderId"
              type="text"
              autoComplete="off"
              maxLength={TESTIMONIAL_LIMITS.orderIdMax}
              value={orderId}
              onChange={(event) => setOrderId(event.target.value)}
              placeholder="From your order email"
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="review-email">Email used at checkout</label>
            <input
              id="review-email"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              maxLength={320}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
            />
          </div>
          <p className={styles.fieldHint}>Only used to check your order. It’s never shown publicly.</p>
        </div>
      </details>

      {/* Honeypot: hidden from people and screen readers, tempting to bots. */}
      <div className={styles.honeypot} aria-hidden="true">
        <label htmlFor="review-website">Website</label>
        <input id="review-website" name="website" type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} />
      </div>

      {error && (
        <p className={styles.formError} role="alert" tabIndex={-1} ref={errorRef}>{error}</p>
      )}

      <button type="submit" className={`${home.primaryButton} ${styles.submitButton}`} disabled={submitting || preparingPhoto}>
        {submitting ? 'Sending your review…' : <>Share my review <Check size={16} aria-hidden="true" /></>}
      </button>
      <p id="review-form-note" className={styles.formNote}>
        {isSignedIn
          ? 'You’re signed in. If you ordered with this account, your review gets a Verified purchase badge.'
          : 'No account needed. Reviews appear after a quick check by Nidhi.'}
      </p>
      {/* Privacy notice: what becomes public and what stays private. */}
      <p className={styles.formNote}>
        The name you enter, your review and any photo you add are shown publicly on this site. Your order
        number and email are only used to verify the purchase.{' '}
        <Link href="/privacy-policy">Privacy Policy</Link>
      </p>
    </form>
  );
}
