// Read-only security checks. Nothing here can change data: private addresses
// must refuse before doing any work, and each request carries an empty body.
import { test, expect } from './fixtures.mjs';

test('security headers are on every page', async ({ request }) => {
  const h = (await request.get('/')).headers();
  expect(h['content-security-policy']).toMatch(/object-src 'none'/);
  expect(h['content-security-policy']).toMatch(/frame-ancestors 'self'/);
  expect(h['x-content-type-options']).toBe('nosniff');
  expect(h['x-frame-options']).toBe('SAMEORIGIN');
  expect(h['strict-transport-security']).toMatch(/max-age=\d{7,}/);
  expect(h['referrer-policy']).toBeTruthy();
  expect(h['x-powered-by']).toBeUndefined();
});

test('private data is refused without a login', async ({ request }) => {
  for (const path of ['/api/orders', '/api/orders/user', '/api/users', '/api/user-profile', '/api/coupons', '/api/analytics/summary',
    '/api/analytics/records', '/api/admin/internal-traffic', '/api/admin/commission-places', '/api/testimonials/admin', '/api/orders/shipment']) {
    expect((await request.get(path)).status(), path).toBe(401);
  }
  const forged = { headers: { cookie: 'nidss_admin_session=eyJhbGciOiJub25lIn0.eyJyb2xlIjoiYWRtaW4ifQ.' } };
  expect((await request.get('/api/orders', forged)).status(), 'forged admin cookie').toBe(401);
});

test('admin changes are refused without a login', async ({ request }) => {
  for (const path of ['/api/products', '/api/banner', '/api/coupons', '/api/categories', '/api/testimonials/admin', '/api/products/inventory', '/api/admin/commission-places']) {
    for (const method of ['POST', 'PUT', 'DELETE']) {
      expect((await request.fetch(path, { method, data: {} })).status(), `${method} ${path}`).toBe(401);
    }
  }
});

test('order addresses do not answer the wrong kind of request', async ({ request }) => {
  for (const path of ['/api/orders/create-cod', '/api/razorpay/create-order', '/api/razorpay/verify-payment', '/api/orders/cancel', '/api/webhooks/razorpay', '/api/bulk-enquiry']) {
    expect((await request.get(path)).status(), path).toBe(405);
  }
});

test('secret and source files are not served', async ({ request }) => {
  for (const path of ['/.env', '/.env.local', '/.git/config', '/package.json', '/lib/mongodb.js', '/next.config.mjs']) {
    expect((await request.get(path)).status(), path).toBe(404);
  }
});

test('typed-in web code is shown as text, never run', async ({ page }) => {
  const attack = '"><img src=x onerror="window.__hacked=1"><script>window.__hacked=1</script>';
  for (const path of [`/search?q=${encodeURIComponent(attack)}`, `/commission?piece=${encodeURIComponent(attack)}`, `/?utm_source=${encodeURIComponent(attack)}`]) {
    await page.goto(path);
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => window.__hacked), path).toBeUndefined();
  }
});

test('public product data has no private fields', async ({ request }) => {
  const body = await (await request.get('/api/products')).text();
  expect(body).not.toMatch(/"(email|phone|address|password|costPrice|token)"/i);
});
