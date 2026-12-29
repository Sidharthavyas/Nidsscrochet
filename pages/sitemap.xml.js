// pages/sitemap.xml.js
import connectDB from '../lib/mongodb';
import Product from '../models/Product';
import { slugify } from '../lib/slug';
import { GUIDES } from '../lib/guides';
import { GIFT_PAGES } from '../lib/gifts';
import { BULK_SEGMENTS } from '../lib/bulkOrders';
import { INTERNATIONAL_MARKETS } from '../lib/internationalMarkets';

const SITE_URL = 'https://www.nidsscrochet.in';

// When the visible text of a page template last changed (shipping rates,
// policy wording, SEO copy). <lastmod> uses the later of this and the newest
// product update, so Google re-crawls pages whose text changed even when no
// product did — e.g. the October shipping-rate change, which old snippets still
// showed. Update the date whenever a page's wording changes.
const CONTENT_UPDATED = {
  home: '2026-12-22',          // commission-first homepage
  collections: '2026-12-22',   // pieces first, commission invitation
  product: '2026-12-24',       // delivery promise + order buttons
  commission: '2026-12-22',
  bulkOrders: '2026-12-29',    // terms, wholesale, buyer-type pages
  about: '2026-12-29',
  reviews: '2026-10-26',
  shipping: '2026-10-27',      // ₹70 / ₹60 / free from ₹1,600
  terms: '2026-12-14',
  privacy: '2026-12-22',
  gifts: '2026-12-24',         // premium gift hub + person/occasion pages
  guides: '2026-12-29',        // price list, Mumbai guide, washing steps
  international: '2026-12-14',  // trust section, Saudi + Singapore pages, gifts to India
};

const contentDate = (key) => `${CONTENT_UPDATED[key]}T00:00:00+05:30`;

/** The later of two dates, as an ISO string (either may be missing). */
function laterOf(a, b) {
  const times = [a, b].map((value) => (value ? new Date(value).getTime() : NaN)).filter(Number.isFinite);
  return times.length ? new Date(Math.max(...times)).toISOString() : null;
}

function escapeXml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toIsoDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function imageEntries(product) {
  const images = Array.from(
    new Set([
      ...(Array.isArray(product.images) ? product.images : []),
      product.image,
    ].filter(Boolean))
  );

  return images
    .map(
      (image) => `
    <image:image>
      <image:loc>${escapeXml(image)}</image:loc>
      <image:title>${escapeXml(`${product.name} | Nidsscrochet`)}</image:title>
      <image:caption>${escapeXml(product.description || product.name)}</image:caption>
    </image:image>`
    )
    .join('');
}

function urlEntry({ loc, lastmod, changefreq, priority, images = '' }) {
  return `
  <url>
    <loc>${escapeXml(loc)}</loc>${lastmod ? `
    <lastmod>${escapeXml(lastmod)}</lastmod>` : ''}${changefreq ? `
    <changefreq>${changefreq}</changefreq>` : ''}${priority ? `
    <priority>${priority}</priority>` : ''}${images}
  </url>`;
}

function generateSitemap(products) {
  const latestProductUpdate = products
    .map((product) => toIsoDate(product.updatedAt || product.createdAt))
    .filter(Boolean)
    .sort()
    .at(-1);

  const staticEntries = [
    urlEntry({
      loc: `${SITE_URL}/`,
      lastmod: laterOf(latestProductUpdate, contentDate('home')),
      changefreq: 'daily',
      priority: '1.0',
    }),
    urlEntry({
      loc: `${SITE_URL}/collections`,
      lastmod: laterOf(latestProductUpdate, contentDate('collections')),
      changefreq: 'weekly',
      priority: '0.9',
    }),
    urlEntry({
      loc: `${SITE_URL}/gifts`,
      lastmod: laterOf(latestProductUpdate, contentDate('gifts')),
      changefreq: 'weekly',
      priority: '0.9',
    }),
    ...GIFT_PAGES.map((page) =>
      urlEntry({
        loc: `${SITE_URL}/gifts/${page.slug}`,
        lastmod: laterOf(latestProductUpdate, contentDate('gifts')),
        changefreq: 'weekly',
        priority: '0.8',
      })
    ),
    urlEntry({
      loc: `${SITE_URL}/commission`,
      lastmod: laterOf(null, contentDate('commission')),
      changefreq: 'monthly',
      priority: '0.9',
    }),
    urlEntry({
      loc: `${SITE_URL}/bulk-orders`,
      lastmod: laterOf(null, contentDate('bulkOrders')),
      changefreq: 'monthly',
      priority: '0.7',
    }),
    ...BULK_SEGMENTS.map((segment) =>
      urlEntry({
        loc: `${SITE_URL}/bulk-orders/${segment.slug}`,
        lastmod: laterOf(null, contentDate('bulkOrders')),
        changefreq: 'monthly',
        priority: '0.7',
      })
    ),
    urlEntry({
      loc: `${SITE_URL}/about`,
      lastmod: laterOf(null, contentDate('about')),
      changefreq: 'monthly',
      priority: '0.7',
    }),
    urlEntry({
      loc: `${SITE_URL}/reviews`,
      lastmod: laterOf(null, contentDate('reviews')),
      changefreq: 'weekly',
      priority: '0.6',
    }),
    urlEntry({
      loc: `${SITE_URL}/guides`,
      lastmod: laterOf(null, contentDate('guides')),
      changefreq: 'monthly',
      priority: '0.6',
    }),
    ...GUIDES.map((guide) =>
      urlEntry({
        loc: `${SITE_URL}/guides/${guide.slug}`,
        lastmod: laterOf(null, `${guide.updated}T00:00:00+05:30`),
        changefreq: 'monthly',
        priority: '0.6',
      })
    ),
    urlEntry({
      loc: `${SITE_URL}/international`,
      lastmod: laterOf(null, contentDate('international')),
      changefreq: 'monthly',
      priority: '0.7',
    }),
    ...INTERNATIONAL_MARKETS.map((m) =>
      urlEntry({
        loc: `${SITE_URL}/international/${m.slug}`,
        lastmod: laterOf(null, contentDate('international')),
        changefreq: 'monthly',
        priority: '0.6',
      })
    ),
    urlEntry({
      loc: `${SITE_URL}/send-gifts-to-india`,
      lastmod: laterOf(null, contentDate('international')),
      changefreq: 'monthly',
      priority: '0.6',
    }),
    urlEntry({
      loc: `${SITE_URL}/shipping-and-returns`,
      lastmod: laterOf(null, contentDate('shipping')),
      changefreq: 'yearly',
      priority: '0.4',
    }),
    urlEntry({
      loc: `${SITE_URL}/terms`,
      lastmod: laterOf(null, contentDate('terms')),
      changefreq: 'yearly',
      priority: '0.3',
    }),
    urlEntry({
      loc: `${SITE_URL}/privacy-policy`,
      lastmod: laterOf(null, contentDate('privacy')),
      changefreq: 'yearly',
      priority: '0.2',
    }),
  ];

  // One entry per real category page.
  const categories = [...new Set(products.map((p) => p.category).filter(Boolean))];
  const categoryEntries = categories.map((name) =>
    urlEntry({
      loc: `${SITE_URL}/collections/${slugify(name)}`,
      lastmod: laterOf(latestProductUpdate, contentDate('collections')),
      changefreq: 'weekly',
      priority: '0.8',
    })
  );

  const productEntries = products.map((product) =>
    urlEntry({
      loc: `${SITE_URL}/product/${product.slug || product._id}`,
      lastmod: laterOf(toIsoDate(product.updatedAt || product.createdAt), contentDate('product')),
      changefreq: 'weekly',
      priority: '0.7',
      images: imageEntries(product),
    })
  );

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset
  xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
  xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"
>${[...staticEntries, ...categoryEntries, ...productEntries].join('')}
</urlset>`;
}

export async function getServerSideProps({ res }) {
  try {
    await connectDB();

    const products = await Product.find(
      { active: true },
      'name slug category description image images updatedAt createdAt'
    )
      .sort({ updatedAt: -1 })
      .lean();

    const sitemap = generateSitemap(products);

    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader(
      'Cache-Control',
      'public, s-maxage=43200, stale-while-revalidate=86400'
    );
    res.end(sitemap);

    return { props: {} };
  } catch (error) {
    console.error('Sitemap generation error:', error);

    // 503 + Retry-After tells crawlers to come back later. A 200 with a
    // three-URL fallback would read as "the site shrank" and is never cached
    // at the edge, so the next request rebuilds the full sitemap.
    res.statusCode = 503;
    res.setHeader('Retry-After', '3600');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end('Sitemap temporarily unavailable');

    return { props: {} };
  }
}

export default function Sitemap() {
  return null;
}