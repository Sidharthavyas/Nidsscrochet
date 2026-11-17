// lib/indexnow.js
// IndexNow tells Bing (and Yandex, Seznam, Naver) that a URL changed, so new
// and edited products are recrawled in hours instead of weeks. ChatGPT search,
// Microsoft Copilot and DuckDuckGo draw on Bing's index, which makes this the
// most direct lever the site has on being found by AI assistants outside India.
//
// The key is public by design: IndexNow verifies ownership by fetching
// https://www.nidsscrochet.in/<key>.txt, which lives in /public.

import { SITE_URL } from './slug';

export const INDEXNOW_KEY = 'b9c12221e31a4322c0f05f74aed937a9';
const ENDPOINT = 'https://api.indexnow.org/indexnow';

/**
 * Submit site paths ("/product/x", "/collections/y") to IndexNow. Production
 * only, fire-and-forget: it never throws and gives up after 3 seconds, so it
 * can't slow down or fail an admin save.
 */
export async function pingIndexNow(paths = []) {
  // Only the live site pings search engines (APP_ENV on Render/any host,
  // VERCEL_ENV on Vercel); previews and local builds never do.
  if (process.env.APP_ENV !== 'production' && process.env.VERCEL_ENV !== 'production') return;

  const urlList = [...new Set(paths.filter(Boolean))]
    .map((path) => (path.startsWith('http') ? path : `${SITE_URL}${path}`))
    .slice(0, 10000);
  if (urlList.length === 0) return;

  try {
    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host: new URL(SITE_URL).host,
        key: INDEXNOW_KEY,
        keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`,
        urlList,
      }),
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok && response.status !== 202) {
      console.warn(`[indexnow] Submission returned ${response.status}`);
    }
  } catch (error) {
    console.warn('[indexnow] Submission failed:', error?.message || error);
  }
}
