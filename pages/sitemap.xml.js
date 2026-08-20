// pages/sitemap.xml.js
import connectDB from '../lib/mongodb';
import Product from '../models/Product';

const SITE_URL = 'https://www.nidsscrochet.in';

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

function urlEntry({ loc, lastmod, images = '' }) {
  return `
  <url>
    <loc>${escapeXml(loc)}</loc>${lastmod ? `
    <lastmod>${escapeXml(lastmod)}</lastmod>` : ''}${images}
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
      lastmod: latestProductUpdate,
    }),
    urlEntry({
      loc: `${SITE_URL}/privacy-policy`,
    }),
  ];

  const productEntries = products.map((product) =>
    urlEntry({
      loc: `${SITE_URL}/product/${product._id}`,
      lastmod: toIsoDate(product.updatedAt || product.createdAt),
      images: imageEntries(product),
    })
  );

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset
  xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
  xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"
>${[...staticEntries, ...productEntries].join('')}
</urlset>`;
}

export async function getServerSideProps({ res }) {
  try {
    await connectDB();

    const products = await Product.find(
      { active: true },
      'name description image images updatedAt createdAt'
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

    const fallbackSitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${SITE_URL}/</loc>
  </url>
  <url>
    <loc>${SITE_URL}/privacy-policy</loc>
  </url>
</urlset>`;

    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=300');
    res.end(fallbackSitemap);

    return { props: {} };
  }
}

export default function Sitemap() {
  return null;
}
