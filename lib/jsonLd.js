// lib/jsonLd.js
// JSON.stringify does NOT make data safe inside <script>: a string containing
// "</script>" would close the tag and let anything after it run as HTML/JS.
// Escaping <, >, & and the two JS line separators keeps the JSON valid for
// search engines while making it impossible to break out of the script tag.

export function safeJsonLd(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}
