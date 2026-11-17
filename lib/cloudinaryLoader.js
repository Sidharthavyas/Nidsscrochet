// lib/cloudinaryLoader.js
// next/image loader that lets Cloudinary resize and convert product photos
// (f_auto = AVIF/WebP for browsers that support it, q_auto = automatic
// quality), instead of the hosting server doing it. Keeps image traffic off
// the app server, which is what exhausted Vercel's "Fast Origin Transfer".
//
// Cloudinary applies chained transformations left to right, and many stored
// product URLs already carry one (e.g. ".../upload/w_1000,q_82,f_auto/v17…").
// The resize therefore goes LAST — just before the version segment — so the
// stored w_1000 can't scale the image back up after we shrink it.
//
// Anything that isn't a Cloudinary upload URL (e.g. /rose.webp in /public) is
// returned unchanged and served as a normal static file.

const MARKER = '/image/upload/';
const VERSION_RE = /^v\d+$/;

export default function cloudinaryLoader({ src, width }) {
  if (typeof src !== 'string' || !src.startsWith('https://res.cloudinary.com/') || !src.includes(MARKER)) {
    return src;
  }
  const [base, rest] = src.split(MARKER);
  const segments = rest.split('/');
  const resize = `f_auto,q_auto,c_limit,w_${width}`;
  const versionAt = segments.findIndex((segment) => VERSION_RE.test(segment));
  // No version segment: transformations (if any) can't be told apart from
  // folders reliably, so put ours first — the public id stays intact.
  if (versionAt === -1) return `${base}${MARKER}${resize}/${rest}`;
  segments.splice(versionAt, 0, resize);
  return `${base}${MARKER}${segments.join('/')}`;
}
