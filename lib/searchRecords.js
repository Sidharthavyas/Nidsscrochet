// lib/searchRecords.js (server only)
// Turns Product documents into the small records lib/search.js indexes. Used by
// /api/search-index (the navbar's instant search) and the /search page, so both
// search exactly the same data.

import Product from '../models/Product';
import { productPath } from './slug';
import { stripEmoji } from './seo';

const numericPrice = (value) => Number.parseFloat(String(value ?? '').replace(/[^\d.]/g, '')) || 0;

function effectivePrice(product) {
  const regular = numericPrice(product.price);
  const sale = numericPrice(product.salePrice);
  return sale > 0 && regular > 0 && sale < regular ? sale : regular;
}

/** Small square Cloudinary thumbnail so the result list stays light. */
function thumbnail(url) {
  if (!url || !url.includes('res.cloudinary.com') || !url.includes('/upload/')) return url || '';
  return url.replace('/upload/', '/upload/c_fill,w_120,h_120,q_auto,f_auto/');
}

export function toSearchRecord(product) {
  return {
    id: String(product._id),
    href: productPath(product),
    name: product.name,
    category: stripEmoji(product.category),
    text: String(product.description || '').slice(0, 300),
    price: effectivePrice(product),
    image: thumbnail(product.images?.[0] || product.image),
    inStock: Number(product.stock) > 0,
  };
}

export async function loadSearchRecords() {
  const products = await Product.find(
    { active: true },
    'name slug category description price salePrice image images stock featured createdAt'
  )
    .sort({ featured: -1, createdAt: -1 })
    .lean();
  return products.map(toSearchRecord);
}
