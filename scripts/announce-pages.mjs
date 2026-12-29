// scripts/announce-pages.mjs
// Tell Bing (IndexNow) that pages were added or changed. Products announce
// themselves when saved in the admin; use this for guides and other pages,
// after a deploy, and only for pages whose content really changed.
//
//   node scripts/announce-pages.mjs about guides/crochet-gifts-in-mumbai
//   (no leading slash: Git Bash rewrites those)
//   add --dry-run to check the pages without sending anything

const SITE = 'https://www.nidsscrochet.in';
const KEY = 'b9c12221e31a4322c0f05f74aed937a9'; // public by design, see lib/indexnow.js

const args = process.argv.slice(2);
const urlList = args.filter((arg) => !arg.startsWith('--')).map((path) => `${SITE}/${path.replace(/^\/+/, '')}`);
if (!urlList.length) {
  console.error('Give at least one path, for example about');
  process.exit(1);
}

const statuses = await Promise.all(urlList.map(async (url) => (await fetch(url, { redirect: 'manual' })).status));
const broken = urlList.filter((_, i) => statuses[i] !== 200);
if (broken.length) {
  console.error('Not live, nothing sent:\n' + broken.join('\n'));
  process.exit(1);
}
if (args.includes('--dry-run')) {
  console.log(`${urlList.length} pages are live. Nothing sent.`);
} else {
  const response = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: new URL(SITE).host, key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList }),
  });
  console.log(`IndexNow answered ${response.status} for ${urlList.length} pages (200 or 202 means accepted).`);
  if (!response.ok) process.exit(1);
}
