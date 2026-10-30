// lib/search.js
// Product search used in two places, so results are identical everywhere:
//   - the navbar search box (components/Navbar.js) builds the index in the
//     browser from /api/search-index once, then every keystroke is an
//     in-memory lookup — no network request per letter;
//   - the /search results page (pages/search.js) runs the same code on the
//     server.
//
// How it works: every product's name, category and description are split into
// normalised words. An inverted index maps each word to the products that use
// it, weighted by where it appears (name > category > description). A query
// word matches index words that START with it ("plu" → "plushie"), its
// synonyms ("plushy" → "plushie", "keyring" → "keychain"), or — for words of
// 5+ letters — words one typo away ("bouqet" → "bouquet"). Every query word must
// match for a product to be returned (AND), then results are ranked by score.

const FIELD_WEIGHT = { name: 6, category: 3, text: 1 };
const PREFIX_FACTOR = 0.75; // "plu" matching "plushie" ranks below a full word
const TYPO_FACTOR = 0.5;

// Each group: `same` words mean the same thing to shoppers; `related` words
// are close but weaker ("amigurumi" is usually, not always, a plushie). A query
// word expands to its whole group, with related words scoring lower.
const SYNONYM_GROUPS = [
  { same: ['plushie', 'plushies', 'plushy', 'plush', 'softtoy', 'stuffed'], related: ['amigurumi', 'toy', 'toys'] },
  { same: ['keychain', 'keychains', 'keyring', 'keyrings', 'keychan'], related: [] },
  { same: ['bouquet', 'bouquets'], related: ['bunch'] },
  { same: ['flower', 'flowers'], related: ['floral', 'bloom', 'blooms'] },
  { same: ['spiderman', 'spider'], related: [] },
  { same: ['cover', 'covers', 'bookcover'], related: [] },
  { same: ['hanging', 'hangings'], related: ['car'] },
  { same: ['gift', 'gifts', 'present'], related: [] },
  { same: ['custom', 'customised', 'customized', 'personalised', 'personalized'], related: [] },
];
const SAME_FACTOR = 0.9;
const RELATED_FACTOR = 0.6;
// word -> [[variant, factor], ...]
const SYNONYMS = new Map();
for (const { same, related } of SYNONYM_GROUPS) {
  for (const word of [...same, ...related]) {
    const wordIsCore = same.includes(word);
    SYNONYMS.set(word, [...same, ...related].map((variant) => [
      variant,
      variant === word ? 1 : wordIsCore && same.includes(variant) ? SAME_FACTOR : RELATED_FACTOR,
    ]));
  }
}

const STOP_WORDS = new Set(['a', 'an', 'and', 'the', 'of', 'for', 'with', 'in', 'to', 'handmade', 'crochet']);

/** Lowercase, strip accents and emoji, join "spider-man"/"key chain" style compounds. */
export function normalize(value = '') {
  return String(value)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&amp;|&/g, ' and ')
    .replace(/\bspider[\s-]+man\b/g, 'spiderman')
    .replace(/\bkey[\s-]+(chain|ring)s?\b/g, 'key$1')
    .replace(/\bsoft[\s-]+toys?\b/g, 'softtoy')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function tokenize(value = '') {
  return normalize(value)
    .split(' ')
    .filter((word) => word && !STOP_WORDS.has(word));
}

/** True when a and b differ by at most one insert/delete/substitute. */
function withinOneEdit(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i += 1; j += 1; continue; }
    edits += 1;
    if (edits > 1) return false;
    if (a.length > b.length) i += 1;
    else if (b.length > a.length) j += 1;
    else { i += 1; j += 1; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

/**
 * Build the index from plain product records:
 * { id, slug, name, category, text?, price, image?, inStock? }.
 */
export function buildSearchIndex(products = []) {
  const docs = products.map((product) => ({ ...product }));
  const postings = new Map(); // word -> Map(docIndex -> weight)

  docs.forEach((doc, docIndex) => {
    for (const [field, weight] of Object.entries(FIELD_WEIGHT)) {
      for (const word of tokenize(doc[field])) {
        if (!postings.has(word)) postings.set(word, new Map());
        const forWord = postings.get(word);
        forWord.set(docIndex, Math.max(forWord.get(docIndex) || 0, weight));
      }
    }
  });

  return { docs, postings, words: [...postings.keys()].sort() };
}

/** Scores for one query word: exact, synonym, prefix and one-typo matches. */
function scoreQueryWord(index, queryWord) {
  const scores = new Map();
  const add = (word, factor) => {
    const forWord = index.postings.get(word);
    if (!forWord) return;
    for (const [docIndex, weight] of forWord) {
      scores.set(docIndex, Math.max(scores.get(docIndex) || 0, weight * factor));
    }
  };

  const variants = SYNONYMS.get(queryWord) || [[queryWord, 1]];
  for (const [variant, factor] of variants) add(variant, factor);

  // Prefix matches via binary search over the sorted word list.
  let lo = 0;
  let hi = index.words.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (index.words[mid] < queryWord) lo = mid + 1; else hi = mid;
  }
  for (let k = lo; k < index.words.length && index.words[k].startsWith(queryWord); k += 1) {
    if (index.words[k] !== queryWord) add(index.words[k], PREFIX_FACTOR);
  }

  if (scores.size === 0 && queryWord.length >= 5) {
    for (const word of index.words) {
      if (withinOneEdit(queryWord, word)) add(word, TYPO_FACTOR);
    }
  }
  return scores;
}

/** Ranked products for a query. Every query word must match. */
export function searchProducts(index, query, limit = 6) {
  const queryWords = tokenize(query);
  if (!index || !normalize(query)) return [];
  // "crochet" / "handmade crochet": every piece matches, so show the catalogue
  // (in-stock first) instead of nothing.
  if (queryWords.length === 0) {
    return [...index.docs]
      .sort((a, b) => Number(b.inStock !== false) - Number(a.inStock !== false))
      .slice(0, limit);
  }

  let combined = null;
  for (const queryWord of queryWords) {
    const scores = scoreQueryWord(index, queryWord);
    if (combined === null) {
      combined = scores;
    } else {
      const next = new Map();
      for (const [docIndex, score] of combined) {
        if (scores.has(docIndex)) next.set(docIndex, score + scores.get(docIndex));
      }
      combined = next;
    }
    if (combined.size === 0) return [];
  }

  const phrase = normalize(query);
  return [...combined.entries()]
    .map(([docIndex, score]) => {
      const doc = index.docs[docIndex];
      const name = normalize(doc.name);
      let bonus = 0;
      if (name.includes(phrase)) bonus += 4;
      if (doc.inStock === false) bonus -= 2;
      return { doc, score: score + bonus };
    })
    .sort((a, b) => b.score - a.score || a.doc.name.localeCompare(b.doc.name))
    .slice(0, limit)
    .map(({ doc }) => doc);
}
