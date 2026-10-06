// components/AnalyticsTracker.js
// ---------------------------------------------------------------------------
// Mounted once in _app.js. Renders nothing.
//
// Sends one view event per route change and derives product / collection views
// and checkout starts from the pathname, so no storefront page needs editing.
// ---------------------------------------------------------------------------

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/router';
import {
  classifyContactHref,
  trackContactClick,
  trackOrderCompleted,
  trackPageView,
} from '../lib/analyticsClient';

export default function AnalyticsTracker() {
  const router = useRouter();
  const lastPathRef = useRef(null);

  // Initial load + client-side navigations
  useEffect(() => {
    const send = (url) => {
      const path = String(url || window.location.pathname).split('?')[0];
      if (path === lastPathRef.current) return; // guard against shallow re-renders
      lastPathRef.current = path;
      trackPageView(path);
    };

    send(window.location.pathname);

    router.events.on('routeChangeComplete', send);
    return () => router.events.off('routeChangeComplete', send);
  }, [router.events]);

  // WhatsApp / Instagram / call taps — one delegated listener for the whole
  // site, so every existing and future contact link is counted without
  // touching the storefront markup. Capture phase means a component that stops
  // propagation can't hide the tap.
  useEffect(() => {
    const onClick = (event) => {
      if (event.type === 'auxclick' && event.button !== 1) return; // ignore right-click
      const anchor = event.target?.closest?.('a[href]');
      if (!anchor) return;
      const type = classifyContactHref(anchor.getAttribute('href'));
      if (type) trackContactClick(type, anchor);
    };

    document.addEventListener('click', onClick, true);
    document.addEventListener('auxclick', onClick, true); // middle-click / open in new tab
    return () => {
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('auxclick', onClick, true);
    };
  }, []);

  // Order confirmation — recorded once per orderId so refreshes don't double count.
  useEffect(() => {
    if (!router.isReady) return;
    if (!String(router.pathname || '').startsWith('/order-success')) return;
    const { orderId } = router.query;
    if (orderId) trackOrderCompleted(Array.isArray(orderId) ? orderId[0] : orderId);
  }, [router.isReady, router.pathname, router.query]);

  return null;
}