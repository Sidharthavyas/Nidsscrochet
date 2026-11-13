// lib/countries.js
// Country display helpers shared by the storefront and the admin analytics.

let regionNames = null;

export function countryName(code) {
  if (!code) return 'Unknown';
  try {
    regionNames = regionNames || new Intl.DisplayNames(['en'], { type: 'region' });
    return regionNames.of(code) || code;
  } catch {
    return code;
  }
}

/** 🇮🇳-style flag from a 2-letter country code. */
export function countryFlag(code) {
  if (!/^[A-Z]{2}$/.test(code || '')) return '🌐';
  return String.fromCodePoint(...[...code].map((c) => 0x1f1a5 + c.charCodeAt(0)));
}
