import "@/styles/globals.css";
import { Poppins } from 'next/font/google';
import Script from 'next/script';
import Head from 'next/head';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { ClerkProvider } from '@clerk/nextjs';
import { CartProvider } from '@/context/CartContext';
import { ToastProvider } from '@/components/Toast';
import AnalyticsTracker from '@/components/AnalyticsTracker';
import WhatsAppFloat from '@/components/WhatsAppFloat';
import CookieConsent from '@/components/CookieConsent';
import { CONSENT_EVENT, hasAnalyticsConsent } from '@/lib/consent';
import { isInternalBrowser } from '@/lib/analyticsClient';

const PRIVATE_ROUTE = /^\/(admin|cart|checkout|orders|order-success|login|signup)(\/|$)/;

const GA_ID = 'G-09GH5HGWGX';

const poppins = Poppins({
  weight: ['400', '500', '600', '700'],
  subsets: ['latin'],
  display: 'swap',
  preload: true,
  fallback: ['-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
});

// Clerk renders its modal in a portal on document.body, outside the
// poppins.className wrapper below — so it cannot inherit the font and was
// falling back to Clerk's own default face. poppins.style.fontFamily hands it
// the generated family name explicitly. CSS custom properties from globals.css
// are avoided here for the same reason: --sans names the literal 'Poppins',
// which next/font never registers.
const SERIF = "Georgia, 'Times New Roman', serif";
const INK = '#3b1725';
const MUTED = '#806b73';
const ROSE = '#b93561';
const ROSE_DEEP = '#84203f';
const LINE = 'rgba(59, 23, 37, 0.13)';
const SOFT_LINE = 'rgba(59, 23, 37, 0.075)';

const clerkAppearance = {
  layout: {
    logoImageUrl: '/brand/nidsscrochet-heart-mark.svg',
    logoPlacement: 'inside',
    socialButtonsVariant: 'blockButton',
    showOptionalFields: false,
  },
  variables: {
    colorPrimary: ROSE,
    colorBackground: '#fffdf9',
    colorInputBackground: '#ffffff',
    colorInputText: INK,
    colorText: INK,
    colorTextSecondary: MUTED,
    colorDanger: '#993946',
    colorSuccess: '#276b4a',
    fontFamily: poppins.style.fontFamily,
    fontFamilyButtons: poppins.style.fontFamily,
    fontSize: '0.9rem',
    borderRadius: '14px',
  },
  elements: {
    // Softer, deeper shadow so the modal sits on the page the way the product
    // cards do, rather than floating like a stock dialog.
    cardBox: {
      borderRadius: '26px',
      border: `1px solid ${SOFT_LINE}`,
      boxShadow: '0 28px 80px rgba(59, 23, 37, 0.14)',
    },
    card: { backgroundColor: '#fffdf9' },
    logoImage: { height: '40px', width: 'auto' },

    // Georgia here echoes the hero type; the rest of the modal stays Poppins.
    headerTitle: {
      fontFamily: SERIF,
      fontWeight: 400,
      fontSize: '1.55rem',
      letterSpacing: '-0.01em',
    },
    headerSubtitle: { fontSize: '0.8rem', color: MUTED },

    // Pill controls, matching every other button on the site.
    socialButtonsBlockButton: {
      borderRadius: '9999px',
      minHeight: '46px',
      border: `1px solid ${LINE}`,
      backgroundColor: '#ffffff',
      fontWeight: 600,
      '&:hover': { backgroundColor: '#fffaf3', borderColor: 'rgba(59, 23, 37, 0.22)' },
    },
    dividerLine: { backgroundColor: SOFT_LINE },
    dividerText: {
      fontSize: '0.68rem',
      fontWeight: 700,
      letterSpacing: '0.08em',
      textTransform: 'uppercase',
      color: MUTED,
    },
    formFieldLabel: {
      fontSize: '0.7rem',
      fontWeight: 700,
      letterSpacing: '0.06em',
      textTransform: 'uppercase',
      color: MUTED,
    },
    formFieldInput: {
      borderRadius: '9999px',
      minHeight: '46px',
      paddingInline: '1.1rem',
      border: `1px solid ${LINE}`,
      '&:focus': { borderColor: ROSE, boxShadow: '0 0 0 3px rgba(185, 53, 97, 0.12)' },
    },
    formButtonPrimary: {
      borderRadius: '9999px',
      minHeight: '46px',
      fontSize: '0.8rem',
      fontWeight: 700,
      letterSpacing: '0.02em',
      textTransform: 'none',
      boxShadow: '0 12px 34px rgba(140, 32, 63, 0.18)',
      '&:hover': { backgroundColor: ROSE_DEEP },
    },

    // The default footer ships a grey strip that reads as a different surface.
    footer: { background: 'transparent', borderTop: `1px solid ${SOFT_LINE}` },
    footerActionText: { fontSize: '0.78rem', color: MUTED },
    footerActionLink: {
      fontWeight: 700,
      color: ROSE,
      '&:hover': { color: ROSE_DEEP },
    },
    identityPreviewEditButton: { color: ROSE },
  },
};

export default function App({ Component, pageProps }) {
  const router = useRouter();

  // Google Analytics only loads once the visitor accepts analytics cookies
  // (components/CookieConsent.js). Withdrawing consent switches it off again.
  const [gaAllowed, setGaAllowed] = useState(false);
  useEffect(() => {
    // Browsers excluded from the admin panel never load Google Analytics.
    const internal = isInternalBrowser();
    setGaAllowed(hasAnalyticsConsent() && !internal);
    const onChange = (event) => {
      const granted = event.detail === 'granted' && !internal;
      setGaAllowed(granted);
      window[`ga-disable-${GA_ID}`] = !granted;
      if (typeof window.gtag === 'function') {
        window.gtag('consent', 'update', { analytics_storage: granted ? 'granted' : 'denied' });
      }
    };
    window.addEventListener(CONSENT_EVENT, onChange);
    return () => window.removeEventListener(CONSENT_EVENT, onChange);
  }, []);

  // Admin pages are never sent to Google Analytics, even on a browser that was
  // not excluded: GA's automatic page views follow client-side navigation, so
  // switch it off before each route change into /admin and back on after.
  const onAdmin = router.pathname.startsWith('/admin');
  useEffect(() => {
    const update = (url) => {
      window[`ga-disable-${GA_ID}`] = !gaAllowed || String(url || '').startsWith('/admin');
    };
    update(router.asPath);
    router.events.on('routeChangeStart', update);
    return () => router.events.off('routeChangeStart', update);
  }, [router, gaAllowed]);

  // Global safety: Reset body overflow on every route change
  // This prevents pages from getting "stuck" if a modal/lightbox leaks overflow:hidden
  useEffect(() => {
    const handleRouteChange = () => {
      // CRITICAL FIX: Aggressively clean up ALL scroll-lock styles
      document.body.style.overflow = '';
      document.body.style.position = ''; // ADDED: Clean up position:fixed
      document.body.style.top = ''; // ADDED: Clean up top offset
      document.body.style.left = '';
      document.body.style.right = '';
      document.body.style.width = '';
      document.body.style.height = '';
      document.body.style.touchAction = '';
      document.body.classList.remove('modal-open');
      document.body.classList.remove('no-scroll');
    };
    
    // Run cleanup immediately on mount (fixes cart page on direct navigation)
    handleRouteChange();
    
    router.events.on('routeChangeStart', handleRouteChange);
    router.events.on('routeChangeComplete', handleRouteChange);
    
    return () => {
      router.events.off('routeChangeStart', handleRouteChange);
      router.events.off('routeChangeComplete', handleRouteChange);
    };
  }, [router]);

  return (
    <ClerkProvider
      publishableKey={process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY}
      appearance={clerkAppearance}
    >
      <CartProvider>
        <ToastProvider>
        <Head>
          {/* Preconnect to Cloudinary — crossOrigin enables full TCP+TLS reuse */}
          <link rel="preconnect" href="https://res.cloudinary.com" crossOrigin="anonymous" />
          <link rel="dns-prefetch" href="https://res.cloudinary.com" />
          {/* Private and transactional pages must never be indexed (robots.txt
              only stops crawling, not indexing of linked URLs). */}
          {PRIVATE_ROUTE.test(router.pathname) && (
            <meta name="robots" content="noindex, nofollow" key="robots" />
          )}
        </Head>
        <div className={poppins.className}>
          {/* Google Analytics — only after analytics consent. Advertising
              signals stay denied: the site runs no ads. */}
          {gaAllowed && !onAdmin && (
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
            strategy="afterInteractive"
          />
          )}
          {gaAllowed && !onAdmin && (
          <Script id="google-analytics" strategy="afterInteractive">
            {`
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('consent', 'default', {
                analytics_storage: 'granted',
                ad_storage: 'denied',
                ad_user_data: 'denied',
                ad_personalization: 'denied'
              });
              gtag('js', new Date());

              gtag('config', '${GA_ID}', {
                page_path: window.location.pathname,
              });
            `}
          </Script>
          )}
          {/* First-party analytics for the admin Overview tab. Cookieless until
              the visitor accepts analytics cookies (see lib/consent.js). */}
          <AnalyticsTracker />
          <Component {...pageProps} />
          {/* Floating "Chat with Us" button — product pages had zero WhatsApp taps
              before this was mounted. Hidden on cart/checkout/admin (see component). */}
          <WhatsAppFloat />
          <CookieConsent />
        </div>
        </ToastProvider>
      </CartProvider>
    </ClerkProvider>
  );
}