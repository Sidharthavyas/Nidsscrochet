// pages/_document.js
import { Html, Head, Main, NextScript } from 'next/document';
import { WHATSAPP_DISPLAY, whatsappUrl } from '../lib/contact';

export default function Document() {
  return (
    <Html lang="en" dir="ltr">
      <Head>
        {/* Favicon set */}
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
        <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
        <link rel="icon" href="/icon-192.png" type="image/png" sizes="192x192" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />



        {/* Google Search Console */}
        <meta name="google-site-verification" content="googleaf9e83b16acc72ba" />

        {/* Pinterest domain verification */}
        <meta name="p:domain_verify" content="3c7d84a6d9ee7155eb2f39c0a7fd1e70" />

        {/* Theme & Tile */}
        <meta name="theme-color" content="#fffaf3" media="(prefers-color-scheme: light)" />
        <meta name="theme-color" content="#fffaf3" media="(prefers-color-scheme: dark)" />
        <meta name="msapplication-TileColor" content="#fffaf3" />
        <meta name="msapplication-TileImage" content="/icon-192.png" />
        <meta name="application-name" content="Nidsscrochet" />
        <meta name="apple-mobile-web-app-title" content="Nidsscrochet" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="format-detection" content="telephone=yes" />

        {/* Preconnect critical origins */}
        <link rel="preconnect" href="https://res.cloudinary.com" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://www.googletagmanager.com" />

        {/* DNS Prefetch */}
        <link rel="dns-prefetch" href="https://www.google-analytics.com" />
        <link rel="dns-prefetch" href="https://res.cloudinary.com" />

        {/* PWA Manifest */}
        <link rel="manifest" href="/manifest.json" />

        {/* Before first paint: if the visitor already made a cookie choice, mark
            <html> so the server-rendered cookie banner stays hidden (no flash).
            New visitors get the banner in the first paint; rendering it only
            after JavaScript made it the late "largest paint" on phones.
            The Razorpay SDK now loads on /checkout only. */}
        <script
          dangerouslySetInnerHTML={{
            __html: "try{var n=navigator,s=n.globalPrivacyControl===true||n.doNotTrack==='1'||window.doNotTrack==='1',c=null;try{c=JSON.parse(localStorage.getItem('nidss_consent')||'null')}catch(e){}if((c&&c.v===2&&(c.analytics!=='granted'||Date.now()-Date.parse(c.at)<=15552000000))||s)document.documentElement.setAttribute('data-consent','set')}catch(e){}",
          }}
        />
      </Head>
      <body>

        {/* Noscript fallback for SEO — visible to bots and script-blocked users */}
        <noscript>
          <style>{`
            .noscript-fallback {
              font-family: Georgia, 'Times New Roman', serif;
              max-width: 520px;
              margin: 72px auto;
              text-align: center;
              padding: 0 24px;
              color: #1a1a1a;
            }
            .noscript-fallback .brand {
              font-size: 2rem;
              font-weight: 700;
              margin-bottom: 6px;
              letter-spacing: 0.5px;
            }
            .noscript-fallback .tagline {
              font-size: 1rem;
              color: #555;
              margin-bottom: 4px;
            }
            .noscript-fallback .location {
              font-size: 0.9rem;
              color: #888;
              margin-bottom: 24px;
            }
            .noscript-fallback p {
              font-size: 0.95rem;
              color: #555;
              line-height: 1.7;
              margin-bottom: 8px;
            }
            .noscript-fallback a {
              color: #b93561;
              text-decoration: none;
              font-weight: 600;
            }
            .noscript-fallback a:hover {
              text-decoration: underline;
            }
            .noscript-fallback .divider {
              width: 48px;
              height: 2px;
              background: #b93561;
              margin: 20px auto;
              border-radius: 2px;
            }
          `}</style>
          <div className="noscript-fallback">
            <p className="brand">Nidsscrochet</p>
            <p className="tagline">Handcrafted crochet from Mumbai</p>
            <p className="location">Mumbai, India</p>
            <div className="divider"></div>
            <p>
              Browse our amigurumi, bouquets, keychains &amp; gifts on{' '}
              <a href="https://www.instagram.com/Nidsscrochet" rel="noopener noreferrer">Instagram @Nidsscrochet</a>
            </p>
            <p>
              Order via WhatsApp:{' '}
              <a href={whatsappUrl()}>{WHATSAPP_DISPLAY}</a>
            </p>
            <p>
              Enable JavaScript to shop online at{' '}
              <a href="https://www.nidsscrochet.in">nidsscrochet.in</a>
            </p>
          </div>
        </noscript>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
