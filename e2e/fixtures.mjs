// Shared test setup. THE SAFETY RULE: the local site talks to the real
// database, so no test may let a write reach the server. Every POST, PUT,
// PATCH and DELETE is answered here with a fake reply, and one that has no fake
// reply fails the test. Outside services (Razorpay, Google, WhatsApp, Clerk)
// are never contacted; product photos from Cloudinary are the one exception.
import { test as base, expect } from '@playwright/test';

// Just enough of Clerk for a signed-out visitor.
const CLERK_STUB = `
  window.Clerk = {
    loaded: true, version: '5', status: 'ready', client: { sessions: [], signIn: {}, signUp: {} },
    session: null, user: null, organization: null,
    load: async () => {}, on(){}, off(){},
    addListener(fn) { fn({ client: this.client, session: null, user: null, organization: null }); return () => {}; },
    openSignIn(){}, mountUserButton(){}, unmountUserButton(){}, __unstable__updateProps: async () => {},
  };`;

// window.__razorpay: 'pay' | 'dismiss' | 'fail' chooses what the shopper does.
const RAZORPAY_STUB = `
  window.Razorpay = class {
    constructor(options) { this.options = options; this.events = {}; window.__razorpayOptions = options; }
    on(name, fn) { this.events[name] = fn; }
    open() {
      const mode = window.__razorpay || 'pay';
      setTimeout(() => {
        if (mode === 'pay') this.options.handler({ razorpay_order_id: this.options.order_id, razorpay_payment_id: 'pay_TEST', razorpay_signature: 'sig_TEST' });
        if (mode === 'dismiss') this.options.modal.ondismiss();
        if (mode === 'fail') this.events['payment.failed']({ error: { description: 'Test card declined' } });
      }, 50);
    }
  };`;

const json = (body, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) });

const FAKE_WRITES = {
  '/api/analytics/track': () => ({ status: 204, body: '' }),
  '/api/analytics/consent': () => json({ success: true }),
  '/api/orders/create-cod': () => json({ success: true, orderId: 'TEST-COD-1', orderAccessToken: 'token' }),
  '/api/razorpay/create-order': () => json({ orderId: 'order_TEST', amount: 100, currency: 'INR', orderAccessToken: 'token' }),
  '/api/razorpay/verify-payment': () => json({ success: true, orderId: 'order_TEST', paymentId: 'pay_TEST' }),
  '/api/orders/cancel': () => json({ success: true }),
  '/api/bulk-enquiry': () => json({ success: true }),
  '/api/coupons/validate': (body) => body?.code === 'TEST10'
    ? json({ success: true, data: { code: 'TEST10', discountType: 'percentage', discountValue: 10 } })
    : json({ success: false, message: 'Invalid coupon code' }),
};

export const test = base.extend({
  /** `site.writes` lists every write the page tried; `site.fake()` overrides one. */
  site: [async ({ context, page, baseURL }, use) => {
    const writes = [];
    const unexpected = [];
    const pageErrors = [];
    const overrides = {};

    await context.route('**/*', async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin === new URL(baseURL).origin) {
        if (request.method() === 'GET' || request.method() === 'HEAD') {
          if (url.pathname === '/api/razorpay/get-order') return route.fulfill(json({ order: null }));
          return route.continue();
        }
        let body = null;
        try { body = request.postDataJSON(); } catch { /* beacon or empty */ }
        writes.push({ path: url.pathname, method: request.method(), body, headers: request.headers() });
        const fake = overrides[url.pathname] || FAKE_WRITES[url.pathname];
        if (!fake) { unexpected.push(`${request.method()} ${url.pathname}`); return route.fulfill(json({ success: false }, 599)); }
        const reply = await fake(body);
        return reply === 'offline' ? route.abort('internetdisconnected') : route.fulfill(reply);
      }
      if (/clerk/.test(url.hostname) && /\.js$/.test(url.pathname)) {
        return route.fulfill({ contentType: 'text/javascript', body: CLERK_STUB });
      }
      if (url.hostname === 'checkout.razorpay.com') return route.fulfill({ contentType: 'text/javascript', body: RAZORPAY_STUB });
      if (url.hostname === 'res.cloudinary.com') return route.continue();
      return route.abort();
    });
    page.on('pageerror', (error) => pageErrors.push(error.message));

    await use({
      writes,
      sent: (path) => writes.filter((write) => write.path === path),
      fake: (path, reply) => { overrides[path] = reply; },
      json,
    });

    expect(unexpected, 'writes with no fake reply').toEqual([]);
    expect(pageErrors, 'uncaught errors on the page').toEqual([]);
  }, { auto: true }],
});

export { expect };

export const isPhone = (page) => page.viewportSize().width < 700;

/** Answer the cookie banner so it does not cover the page. */
export async function rejectCookies(page) {
  await page.getByRole('button', { name: 'Reject analytics' }).click();
  await expect(page.getByRole('dialog', { name: 'Cookie choices' })).toHaveCount(0);
}

/** The text a WhatsApp link would open with, plus the number it goes to. */
export async function whatsappMessage(link) {
  const url = new URL(await link.getAttribute('href'));
  return { number: url.pathname.slice(1), text: url.searchParams.get('text') || '' };
}

export const PIECES = {
  elephant: '/product/handmade-crochet-white-elephant-plushie-amigurumi-toy', // no COD
  cod: '/product/handmade-crochet-yellow-rose-and-amp-sunflower-bouquet', // COD
  soldOut: '/product/handmade-crochet-moon-and-star-keychain',
};

/** One page of each kind. */
export const PAGES = [
  '/', '/about', '/commission', '/gifts', '/gifts/valentines-day', '/gifts/birthday', '/gifts/for-girlfriend', '/gifts/womens-day', '/gifts/wedding-bouquet', '/collections',
  '/collections/bouquet', PIECES.elephant, PIECES.soldOut, '/guides', '/guides/crochet-gifts-vs-other-gifts',
  '/guides/handmade-crochet-price-india', '/guides/crochet-gifts-in-mumbai', '/guides/crochet-gift-trends-2027',
  '/bulk-orders', '/bulk-orders/wholesale', '/international', '/send-gifts-to-india', '/reviews', '/search?q=rose', '/shipping-and-returns',
  '/terms', '/privacy-policy', '/cart', '/orders', '/no-such-page',
];
