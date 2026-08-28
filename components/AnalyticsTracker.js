// components/AnalyticsTracker.js
// ---------------------------------------------------------------------------
// Mounted once in _app.js. Renders nothing.
//
// Sends one view event per route change and derives product / collection views
// and checkout starts from the pathname, so no storefront page needs editing.
// ---------------------------------------------------------------------------

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/router';
import { trackPageView, trackOrderCompleted } from '../lib/analyticsClient';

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

  // Order confirmation — recorded once per orderId so refreshes don't double count.
  useEffect(() => {
    if (!router.isReady) return;
    if (!String(router.pathname || '').startsWith('/order-success')) return;
    const { orderId } = router.query;
    if (orderId) trackOrderCompleted(Array.isArray(orderId) ? orderId[0] : orderId);
  }, [router.isReady, router.pathname, router.query]);

  return null;
}