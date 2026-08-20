// lib/slug.js
// Central place for turning product names into clean, stable URLs.

const OBJECT_ID_RE = /^[a-f\d]{24}$/i;

/**
 * True if the string is a raw MongoDB ObjectId (the old URL format).
 */
export function isObjectId(value) {
  return OBJECT_ID_RE.test(String(value || '').trim());
}

/**
 * Convert any product name into a lowercase, hyphenated, ASCII-safe slug.
 *
 *   "Rose Bouquet 🌹 (Red)"  ->  "rose-bouquet-red"
 *   "Teddy — Small/Large"    ->  "teddy-small-large"
 */
export function slugify(input) {
  return String(input || '')
    .normalize('NFKD')                       // split accents from letters
    .replace(/[\u0300-\u036f]/g, '')         // drop the accent marks
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '') // drop emoji
    .replace(/['’`"]/g, '')                  // apostrophes vanish, not become hyphens
    .replace(/&/g, ' and ')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')             // everything else becomes a hyphen
    .replace(/^-+|-+$/g, '')                 // trim leading/trailing hyphens
    .replace(/-{2,}/g, '-')                  // collapse runs
    .slice(0, 70)                            // keep URLs short — Google truncates long ones
    .replace(/-+$/g, '');
}

/**
 * Build a slug that is guaranteed unique for this collection.
 * `existsFn` should return true if the candidate slug is already taken.
 */
export async function uniqueSlug(base, existsFn) {
  const root = slugify(base) || 'product';
  if (!(await existsFn(root))) return root;

  for (let i = 2; i < 100; i += 1) {
    const candidate = `${root}-${i}`;
    if (!(await existsFn(candidate))) return candidate;
  }
  // Extremely unlikely fallback
  return `${root}-${Date.now().toString(36)}`;
}

/**
 * The one function every component should use to link to a product.
 * Falls back to the ObjectId so nothing 404s while slugs are backfilling.
 */
export function productPath(product) {
  if (!product) return '/';
  const key = product.slug || product._id || product.id;
  return `/product/${key}`;
}

/**
 * Absolute URL version, for canonical tags, OG tags and JSON-LD.
 */
export const SITE_URL = 'https://www.nidsscrochet.in';

export function productUrl(product) {
  return `${SITE_URL}${productPath(product)}`;
}