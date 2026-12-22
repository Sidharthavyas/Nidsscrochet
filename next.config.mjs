/** @type {import('next').NextConfig} */
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const devEval = process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : '';
const inlineScripts = " 'unsafe-inline'";

const nextConfig = {
  reactStrictMode: true,

  // Pin workspace root so Next.js doesn't pick up configs from parent directories
  outputFileTracingRoot: __dirname,

  // Image optimization is done by Cloudinary (lib/cloudinaryLoader.js), not by
  // the hosting server: no per-size image traffic through the app.
  images: {
    loader: 'custom',
    loaderFile: './lib/cloudinaryLoader.js',
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
        pathname: '/**',
      },
    ],
    deviceSizes: [390, 640, 828],   // mobile-first breakpoints
    imageSizes: [160, 320, 400],
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 60 * 60 * 24 * 30, // 30 days
    // Configure quality levels to prevent Next.js 16 warning
    qualities: [75, 80, 85, 90, 100],
  },

  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_SITE_URL: 'https://www.nidsscrochet.in',
  },

  // Compiler optimizations
  compiler: {
    // Strip debug logging in production, but KEEP errors and warnings — they are
    // the only record of failed payments, refunds and rejected attacks in the
    // Vercel logs. (Previously every console.error was removed too.)
    removeConsole: process.env.NODE_ENV === 'production' ? { exclude: ['error', 'warn'] } : false,
  },

  experimental: {
    serverActions: {
      // L-3: Reduced from 10 MB — admin uploads go through Cloudinary; 2 MB is sufficient
      bodySizeLimit: '2mb',
    },
    // Optimize package imports
    optimizePackageImports: ['framer-motion'],
  },

  // Enable gzip compression
  compress: true,

  // Generate ETags for caching
  generateEtags: true,

  // PoweredByHeader disabled for security
  poweredByHeader: false,

  // Alias: the Merchant Center feed is also served at /feed/google-merchant.xml
  // (same content as /merchant-feed.xml; either URL can be submitted).
  async rewrites() {
    return [{ source: '/feed/google-merchant.xml', destination: '/merchant-feed.xml' }];
  },

  // Retired URLs. permanent: true sends a 308, which passes ranking signals on.
  async redirects() {
    return [
      // UK country page withdrawn (no EU/UK targeting without a GDPR representative).
      { source: '/international/uk', destination: '/international', permanent: false },
      // Price-led gift pages retired in Dec 2026 (premium positioning): both
      // old addresses go to the premium gift hub.
      { source: '/collections/gifts-under-500', destination: '/gifts', permanent: true },
      { source: '/collections/gifts-under-800', destination: '/gifts', permanent: true },
      // Same bouquet as the other listing, hidden Dec 2026. Temporary (not 308) in
      // case it is shown again; remove this line if it is.
      { source: '/product/handmade-crochet-daisy-bouquet-5-flowers', destination: '/product/handmade-crochet-daisy-forever-flower', permanent: false },
      // Addresses people and crawlers guess for a shop (Search Console reported
      // a 404 in Dec 2026). Each goes to the page that answers it.
      ...[
        ['/shop', '/collections'],
        ['/products', '/collections'],
        ['/product', '/collections'],
        ['/collections/all', '/collections'],
        ['/collections/gifts', '/gifts'],
        ['/gift', '/gifts'],
        ['/about', '/#story'],
        ['/contact', '/shipping-and-returns'],
        ['/blog', '/guides'],
        ['/index.html', '/'],
        ['/collections/plushie', '/collections/plushies'],
        ['/collections/keychain', '/collections/keychains'],
        ['/collections/forever-flowers', '/collections/flowers'],
        ['/collections/bouquets', '/collections/bouquet'],
      ].map(([source, destination]) => ({ source, destination, permanent: true })),
    ];
  },

  // Security Headers
  async headers() {
    return [
      {
        // CORS for the API (previously set in vercel.json, so it applies on
        // any host).
        source: '/api/:path*',
        headers: [
          { key: 'Access-Control-Allow-Credentials', value: 'true' },
          { key: 'Access-Control-Allow-Origin', value: 'https://www.nidsscrochet.in' },
          { key: 'Access-Control-Allow-Methods', value: 'GET,OPTIONS,PATCH,DELETE,POST,PUT' },
          {
            key: 'Access-Control-Allow-Headers',
            value: 'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization, X-Checkout-Token, X-Order-Access-Token',
          },
        ],
      },
      {
        // Aggressive caching for static assets (images, fonts, icons)
        source: '/(.*)\\.(jpg|jpeg|png|webp|avif|svg|ico|woff|woff2|css|js)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on'
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload'
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN'
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff'
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block'
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin'
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()'
          },
          {
            // Pages Router ISR/static pages need inline bootstrap scripts. Keep unsafe-eval dev-only.
            // User-supplied HTML is still escaped/sanitized server-side; object-src stays disabled.
            key: 'Content-Security-Policy',
            value: `
              default-src 'self';
              script-src 'self'${inlineScripts}${devEval} https://www.googletagmanager.com https://www.google-analytics.com https://*.clerk.accounts.dev https://*.clerk.com https://clerk.Nidsscrochet.in https://challenges.cloudflare.com https://checkout.razorpay.com https://api.razorpay.com https://cdn.razorpay.com;
              style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
              img-src 'self' data: https: blob:;
              font-src 'self' https://checkout.razorpay.com https://fonts.gstatic.com;
              connect-src 'self' https://res.cloudinary.com https://www.google-analytics.com https://region1.google-analytics.com https://www.googletagmanager.com https://*.clerk.accounts.dev https://*.clerk.com https://clerk.Nidsscrochet.in https://clerk-telemetry.com https://challenges.cloudflare.com https://lumberjack.razorpay.com https://api.razorpay.com https://cdn.razorpay.com https://*.juspay.in;
              frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com https://*.clerk.accounts.dev https://*.clerk.com https://clerk.Nidsscrochet.in https://challenges.cloudflare.com https://*.juspay.in;
              worker-src 'self' blob:;
              frame-ancestors 'self';
              object-src 'none';
              base-uri 'self';
              form-action 'self' https://api.razorpay.com;
            `.replace(/\s{2,}/g, ' ').trim()
          }
        ],
      },
    ];
  },
};

export default nextConfig;