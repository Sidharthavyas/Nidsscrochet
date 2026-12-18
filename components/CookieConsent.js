// components/CookieConsent.js
// Cookie choice banner, mounted once in _app.js. Shown until the visitor picks,
// and again whenever "Cookie settings" in the footer is used. Accept and Reject
// are equally prominent, as GDPR guidance and India's DPDP Act expect for a
// free choice. The choice itself lives in lib/consent.js.

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import styles from '../styles/CookieConsent.module.css';
import { OPEN_SETTINGS_EVENT, readConsent, saveConsent } from '../lib/consent';

export default function CookieConsent() {
  const router = useRouter();
  // Rendered on the server so new visitors see it in the first paint. For
  // visitors who already chose, an inline script in _document.js marks <html>
  // with data-consent="set" and CSS hides the banner before it is painted;
  // after hydration it is removed from the DOM here.
  const [open, setOpen] = useState(true);

  useEffect(() => {
    if (readConsent() !== null) setOpen(false);
    // Expired "yes" (lib/consent.js GRANT_MAX_AGE_DAYS): make sure it shows.
    else document.documentElement.removeAttribute('data-consent');
    const show = () => {
      document.documentElement.removeAttribute('data-consent');
      setOpen(true);
    };
    window.addEventListener(OPEN_SETTINGS_EVENT, show);
    return () => window.removeEventListener(OPEN_SETTINGS_EVENT, show);
  }, []);

  // Staff screens have no analytics and don't need the banner.
  if (!open || router.pathname.startsWith('/admin')) return null;

  const choose = (value) => {
    saveConsent(value);
    setOpen(false);
  };

  return (
    <div className={styles.banner} role="dialog" aria-live="polite" aria-label="Cookie choices">
      <p className={styles.text}>
        Cart and login cookies are always on. With your permission we also use analytics (Google
        Analytics and our own counter) to see which pages you view, how you found us and which
        buttons you tap. No ads. Shopping and WhatsApp work the same either way.{' '}
        <Link href="/privacy-policy#cookies">Privacy &amp; cookies</Link>
      </p>
      <div className={styles.actions}>
        <button type="button" className={styles.button} onClick={() => choose('denied')}>
          Reject analytics
        </button>
        <button type="button" className={styles.button} onClick={() => choose('granted')}>
          Accept analytics
        </button>
      </div>
    </div>
  );
}
