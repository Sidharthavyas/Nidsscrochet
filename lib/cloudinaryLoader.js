// lib/cloudinaryLoader.js
// next/image loader that lets Cloudinary resize and convert product photos
// (f_auto = AVIF/WebP for browsers that support it, q_auto = automatic
// quality), instead of the hosting server doing it. Keeps image traffic off
// the app server, which is what exhausted Vercel's "Fast Origin Transfer".
//
// Anything that isn't a Cloudinary upload URL (e.g. /rose.webp in /public) is
// returned unchanged and served as a normal static file.

const MARKER = '/image/upload/';

export default function cloudinaryLoader({ src, width }) {
  if (typeof src === 'string' && src.startsWith('https://res.cloudinary.com/') && src.includes(MARKER)) {
    const [base, rest] = src.split(MARKER);
    return `${base}${MARKER}f_auto,q_auto,c_limit,w_${width}/${rest}`;
  }
  return src;
}
