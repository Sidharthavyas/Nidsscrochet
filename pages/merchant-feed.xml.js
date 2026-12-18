// pages/merchant-feed.xml.js
// Google Merchant Center product feed (RSS 2.0 with the g: namespace), served
// at /merchant-feed.xml. Add it in Merchant Center as a "scheduled fetch"
// product source so every active product is listed in free Shopping
// listings, Gemini product cards and AI Overviews. Google's own crawl of the
// product pages only picked up about half the catalogue (Dec 2026).
//
// Prices, shipping and handling time use the same rules as the product page
// JSON-LD (pages/product/[id].js), so the feed and the landing page always
// agree; a mismatch gets items disapproved. Handmade pieces have no GTIN, so
// identifier_exists is "no".

import connectDB from '../lib/mongodb';
import Product from '../models/Product';
import { SITE_URL, productPath } from '../lib/slug';
import { stripEmoji } from '../lib/seo';
import { leadTimeFor, tierShippingFor } from '../lib/shipping';

const BRAND = 'Nidsscrochet';

const moneyNumber = (value) => Number.parseFloat(String(value ?? '').replace(/[^\d.]/g, '')) || 0;
const hasValidSale = (product) => {
  const regular = moneyNumber(product?.price);
  const sale = moneyNumber(product?.salePrice);
  return sale > 0 && regular > 0 && sale < regular;
};
const effectivePrice = (product) => (hasValidSale(product) ? product.salePrice : product?.price);
// Google product taxonomy (full path text is accepted). Decided from the name
// first, since several plushies and keychains are filed under "Custom".
function googleCategory(product) {
  const text = `${product.name || ''} ${product.category || ''}`;
  if (/keychain|key ring|keyring/i.test(text)) return 'Apparel & Accessories > Handbag & Wallet Accessories > Keychains';
  if (/plush|amigurumi|teddy|\bdolls?\b|soft toy/i.test(text) && !/bouquet|cover|hanging/i.test(text)) {
    return 'Toys & Games > Toys > Dolls, Playsets & Toy Figures > Stuffed Animals';
  }
  if (/bouquet|flower|rose|tulip|daisy|sunflower|carnation/i.test(text)) return 'Home & Garden > Decor > Artificial Flora';
  return 'Arts & Entertainment > Hobbies & Creative Arts > Arts & Crafts';
}

const inr = (value) => `${moneyNumber(value).toFixed(2)} INR`;

function escapeXml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const tag = (name, value) => (value === undefined || value === null || value === '' ? '' : `
      <g:${name}>${escapeXml(value)}</g:${name}>`);

function itemXml(product) {
  const images = Array.from(new Set([product.image, ...(Array.isArray(product.images) ? product.images : [])].filter(Boolean)));
  if (!images.length || moneyNumber(product.price) <= 0) return '';

  const title = stripEmoji(product.name || '').slice(0, 150);
  const description = stripEmoji(product.description || product.name || '').slice(0, 5000);
  const shipping = product.shipping_charges ?? tierShippingFor(moneyNumber(effectivePrice(product)));
  const lead = leadTimeFor(product);

  return `
    <item>${tag('id', String(product._id))}${tag('title', title)}${tag('description', description)}${tag('link', `${SITE_URL}${productPath(product)}`)}${tag('image_link', images[0])}${images
      .slice(1, 11)
      .map((url) => tag('additional_image_link', url))
      .join('')}${tag('availability', product.stock > 0 ? 'in_stock' : 'out_of_stock')}${tag('price', inr(product.price))}${hasValidSale(product) ? tag('sale_price', inr(product.salePrice)) : ''}${tag('brand', BRAND)}${tag('condition', 'new')}${tag('identifier_exists', 'no')}${tag('google_product_category', googleCategory(product))}${tag('product_type', `Handmade crochet > ${product.category || 'Gifts'}`)}${tag('material', product.material)}${tag('min_handling_time', lead.min)}${tag('max_handling_time', lead.max)}
      <g:shipping>
        <g:country>IN</g:country>
        <g:service>Standard</g:service>
        <g:price>${escapeXml(inr(shipping))}</g:price>
      </g:shipping>
    </item>`;
}

export async function getServerSideProps({ res }) {
  try {
    await connectDB();
    const products = await Product.find(
      { active: true },
      'name slug category description image images price salePrice stock shipping_charges madeToOrderDays material'
    )
      .sort({ updatedAt: -1 })
      .lean();

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>${BRAND} handmade crochet</title>
    <link>${SITE_URL}</link>
    <description>Handmade crochet flowers, bouquets, plushies, keychains and custom gifts from Mumbai, India.</description>${products.map(itemXml).join('')}
  </channel>
</rss>`;

    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
    res.end(xml);
  } catch (error) {
    console.error('Merchant feed error:', error);
    // 503 makes Merchant Center retry later instead of reading an empty feed
    // as "every product was removed".
    res.statusCode = 503;
    res.setHeader('Retry-After', '3600');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end('Feed temporarily unavailable');
  }
  return { props: {} };
}

export default function MerchantFeed() {
  return null;
}
