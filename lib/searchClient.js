// lib/searchClient.js (browser only)
// Loads /api/search-index once per page visit and builds the in-memory index
// (lib/search.js). Every search box shares the same promise, so opening search
// twice, or on two components, never downloads the catalogue twice.

import { buildSearchIndex } from './search';

let indexPromise = null;

export function loadSearchIndex() {
  if (!indexPromise) {
    indexPromise = fetch('/api/search-index')
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(`HTTP ${response.status}`))))
      .then((data) => buildSearchIndex(Array.isArray(data?.products) ? data.products : []))
      .catch((error) => {
        indexPromise = null; // allow a retry next time search is opened
        throw error;
      });
  }
  return indexPromise;
}
