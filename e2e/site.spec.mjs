// Every address in the sitemap, and every internal link on those pages.
import { test, expect } from './fixtures.mjs';

const LIVE = 'https://www.nidsscrochet.in';

async function pool(items, size, work) {
  const queue = [...items];
  await Promise.all(Array.from({ length: size }, async () => { while (queue.length) await work(queue.shift()); }));
}

const decode = (s) => s.replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"');

test('sitemap pages, search details and internal links', async ({ request }) => {
  test.setTimeout(180_000);
  const xml = await (await request.get('/sitemap.xml')).text();
  const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => decode(m[1]).replace(LIVE, '') || '/');
  expect(paths.length).toBeGreaterThan(80);
  expect(new Set(paths).size, 'no address listed twice').toBe(paths.length);

  const problems = [];
  const titles = new Map();
  const descriptions = new Map();
  const linkedFrom = new Map();
  const ids = new Map();

  await pool(paths, 6, async (path) => {
    const res = await request.get(path, { maxRedirects: 0 });
    if (res.status() !== 200) { problems.push(`${path}: ${res.status()}`); return; }
    const html = await res.text();
    const title = decode(html.match(/<title[^>]*>([^<]*)/)?.[1] || '');
    const description = decode(html.match(/<meta name="description" content="([^"]*)"/)?.[1] || '');
    const canonical = decode(html.match(/<link rel="canonical" href="([^"]*)"/)?.[1] || '');
    if (!title) problems.push(`${path}: no title`);
    if (!description) problems.push(`${path}: no description`);
    if (!/<meta property="og:image" content="https:/.test(html)) problems.push(`${path}: no photo for shared links`);
    if (canonical.replace(/\/$/, '') !== `${LIVE}${path}`.replace(/\/$/, '')) problems.push(`${path}: canonical is ${canonical}`);
    if (/<meta name="robots" content="[^"]*noindex/.test(html)) problems.push(`${path}: noindex but in the sitemap`);
    if ((html.match(/<h1[\s>]/g) || []).length !== 1) problems.push(`${path}: not exactly one h1`);
    if (titles.has(title)) problems.push(`${path}: same title as ${titles.get(title)}`);
    if (descriptions.has(description)) problems.push(`${path}: same description as ${descriptions.get(description)}`);
    titles.set(title, path);
    descriptions.set(description, path);
    for (const [, block] of html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
      try { JSON.parse(block); } catch { problems.push(`${path}: broken JSON-LD`); }
    }
    ids.set(path, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
    for (const [, href] of html.matchAll(/<a [^>]*?href="(\/[^"]*|#[^"]*)"/g)) {
      const link = decode(href.startsWith('#') ? path + href : href);
      if (!linkedFrom.has(link)) linkedFrom.set(link, path);
    }
  });

  // The "page not found" page is not in the sitemap, but its links matter most.
  const lost = await (await request.get('/no-such-page')).text();
  for (const [, href] of lost.matchAll(/<a [^>]*?href="(\/[^"]*)"/g)) if (!linkedFrom.has(href)) linkedFrom.set(href, '404 page');

  await pool([...new Set([...linkedFrom.keys()].map((l) => l.split('#')[0]))], 6, async (link) => {
    const res = await request.get(link, { maxRedirects: 0 });
    const from = [...linkedFrom].find(([l]) => l.split('#')[0] === link)[1];
    if (res.status() !== 200) problems.push(`link ${link} on ${from}: ${res.status()}`);
  });
  for (const [link, from] of linkedFrom) {
    const [path, id] = link.split('#');
    if (id && ids.has(path) && !ids.get(path).has(id)) problems.push(`link ${link} on ${from}: nothing has id "${id}"`);
  }

  console.log(`checked ${paths.length} pages and ${linkedFrom.size} links`);
  expect(problems).toEqual([]);
});

test('old and guessed addresses still lead somewhere', async ({ request }) => {
  for (const path of ['/shop', '/gift', '/collections/gifts', '/collections/gifts-under-800', '/about', '/blog', '/collections/bouquets']) {
    expect((await request.get(path)).status(), path).toBe(200);
  }
  expect((await request.get('/no-such-page')).status()).toBe(404);
  expect((await request.get('/product/no-such-piece')).status()).toBe(404);
  expect((await request.get('/collections/no-such-collection')).status()).toBe(404);
});

test('nobody promises a client\'s design is never repeated', async ({ request }) => {
  // The studio does remake designs (owner, Dec 2026).
  for (const path of ['/', '/commission', '/gifts', '/guides/crochet-gifts-vs-other-gifts', '/llms.txt']) {
    const html = await (await request.get(path)).text();
    expect(html, path).not.toMatch(/never (be )?(repeat|remad|made again)|only one in the world|no one else/i);
  }
});

test('pages do not say every piece is made in Mumbai', async ({ request }) => {
  // The studio is in Mumbai; its 30+ artists are there and across India (owner, Dec 2026).
  for (const path of ['/', '/commission', '/gifts', '/gifts/for-girlfriend', '/collections', '/bulk-orders', '/international', '/reviews', '/terms', '/shipping-and-returns', '/llms.txt']) {
    const text = (await (await request.get(path)).text())
      .replace(/<script id="__NEXT_DATA__"[\s\S]*?<\/script>/, '') // product descriptions from the database
      .replace(/<!-- -->/g, '');
    expect(text, path).not.toMatch(/artists in Mumbai(?! and across India)|HANDMADE IN MUMBAI|(made|crocheted) by hand in Mumbai|by hand, in our Mumbai/);
  }
});

test('a piece with no reviews shows the shop rating, labelled as the shop\'s, never an empty table', async ({ request }) => {
  const html = await (await request.get('/product/handmade-crochet-daisy-forever-flower')).text();
  const text = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<!-- -->/g, '').replace(/<[^>]+>/g, ' ');
  expect(text).not.toMatch(/\b0\s+reviews/);
  expect(text).toMatch(/\d\.\d from \d+ shop reviews/);
  expect(html).not.toContain('aggregateRating'); // a shop rating is not a rating of this piece
});

test('the homepage names the four steps and the commission page explains them', async ({ request }) => {
  const steps = ['Tell us the story', 'We design it with you', 'You see it being made', 'It arrives with its story'];
  const home = await (await request.get('/')).text();
  for (const words of steps) expect(home).toContain(words);
  const commission = await (await request.get('/commission')).text();
  for (const words of [...steps, 'The Story Brief', 'photo halfway']) expect(commission).toContain(words);
});

test('the homepage stays light, but still links to every piece, collection and gift page', async ({ request }) => {
  const html = await (await request.get('/')).text();
  const main = html.match(/<main[\s\S]*?<\/main>/)[0];
  const xml = await (await request.get('/sitemap.xml')).text();
  const paths = [...xml.matchAll(/<loc>https?:\/\/[^/<]+(\/(?:product|collections|gifts)\/[^<]+)<\/loc>/g)].map((m) => m[1]);
  expect(paths.length).toBeGreaterThan(60);
  expect(paths.filter((path) => !main.includes(`href="${path}"`))).toEqual([]);
  // Paragraphs only: product names and links are not reading.
  const words = [...main.matchAll(/<p[ >][\s\S]*?<\/p>/g)].map((m) => m[0].replace(/<[^>]+>/g, ' ')).join(' ').split(/\s+/).filter(Boolean);
  expect(words.length).toBeLessThan(420);
  // Every answer the homepage points to has to exist.
  for (const [, href] of main.matchAll(/href="([^"]+)" data-cta="homepage_help_link"|data-cta="homepage_help_link" href="([^"]+)"/g)) if (href) expect((await request.get(href.split('#')[0])).status(), href).toBe(200);
});

test('Google descriptions are whole sentences on every page in the sitemap', async ({ request }) => {
  const xml = await (await request.get('/sitemap.xml')).text();
  const paths = [...new Set([...xml.matchAll(/<loc>https?:\/\/[^/<]+([^<]*)<\/loc>/g)].map((m) => m[1] || '/'))];
  expect(paths.length).toBeGreaterThan(50);
  const cut = [];
  for (let i = 0; i < paths.length; i += 8) {
    await Promise.all(paths.slice(i, i + 8).map(async (path) => {
      const html = await (await request.get(path)).text();
      const text = html.match(/<meta name="description" content="([^"]*)"/)?.[1] || '';
      if (!text || text.includes('…')) cut.push(`${path}: ${text}`);
    }));
  }
  expect(cut).toEqual([]);
});

test('bulk pages all quote the same minimum order', async ({ request }) => {
  for (const path of ['/bulk-orders', '/bulk-orders/wholesale', '/bulk-orders/corporate-gifts', '/bulk-orders/return-gifts', '/llms.txt']) {
    const text = (await (await request.get(path)).text()).replace(/<!-- -->/g, '');
    expect(text, path).toContain('20 soft toys, 30 single flowers, 40 keychains or 40 dolls');
    expect(text, path).not.toMatch(/\b(12|25)[ -]pieces?\b/);
  }
});

test('price answers give real numbers, on the page and in the FAQ data', async ({ request }) => {
  for (const path of ['/guides/handmade-crochet-price-india', '/guides/crochet-gifts-in-mumbai']) {
    const html = await (await request.get(path)).text();
    expect(html, path).not.toContain('{price:');
    expect(html, path).toMatch(/"text":"[^"]*cost ₹[\d,]+ to ₹[\d,]+/);
  }
});

test('the business data on the homepage has delivery, returns and the founder', async ({ request }) => {
  const html = await (await request.get('/')).text();
  const blocks = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs)].map((m) => JSON.parse(m[1]));
  const org = blocks.flatMap((b) => b['@graph'] || [b]).find((node) => node['@id']?.endsWith('#organization'));
  expect(org.hasShippingService.shippingConditions.map((c) => c.shippingRate.value)).toEqual([70, 60, 0]);
  expect(org.hasMerchantReturnPolicy.returnPolicyCategory).toContain('MerchantReturnNotPermitted');
  expect((await request.get(new URL(org.founder.url).pathname)).status()).toBe(200);
});

test('new occasion pages and the trends guide are live, linked and dated', async ({ request }) => {
  const hub = await (await request.get('/gifts')).text();
  const home = await (await request.get('/')).text();
  for (const path of ['/gifts/womens-day', '/gifts/wedding-bouquet']) {
    expect(hub, path).toContain(`href="${path}"`);
    expect(home, path).toContain(`href="${path}"`);
    expect((await (await request.get(path)).text()), path).toContain('/product/');
  }
  expect(await (await request.get('/guides')).text()).toContain('/guides/crochet-gift-trends-2027');
  const valentine = await (await request.get('/gifts/valentines-day')).text();
  for (const day of ['Rose Day, 7 February', 'Teddy Day, 10 February']) expect(valentine).toContain(day);
  const trends = await (await request.get('/guides/crochet-gift-trends-2027')).text();
  expect(trends).toContain('https://ppc.land/');
  expect(trends).not.toContain('{price:');
});
