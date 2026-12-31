// Simulated acceptance test: each test is one customer trying to get something
// done, start to finish. No real person was involved, and orders, payments and
// messages are faked (see fixtures.mjs).
import { test, expect, PIECES, isPhone, rejectCookies, whatsappMessage } from './fixtures.mjs';
import { fillCheckout } from './checkout.mjs';

const STUDIO = '917559456758';
const main = (page) => page.locator('main');

// Today's price from the page itself: the owner can change it in admin at any time.
async function priceOf(request, path) {
  const html = await (await request.get(path)).text();
  const price = Number(html.match(/"offers":\{[^}]*?"price":"?([\d.]+)/)?.[1]);
  expect(price, `price on ${path}`).toBeGreaterThan(0);
  return price;
}

async function addToBag(page, path) {
  await page.goto(path);
  await page.locator('main').getByRole('button', { name: 'Add to bag' }).first().click();
  await expect(page.getByRole('button', { name: 'Added to bag' })).toBeVisible();
}

test('UAT-01 anniversary gift: home, Find a gift, piece, WhatsApp', async ({ page }) => {
  await page.goto('/');
  await rejectCookies(page);
  await main(page).getByRole('link', { name: 'Find a gift' }).click();
  await expect(page).toHaveURL(/\/gifts$/);
  await main(page).locator('a[href="/gifts/anniversary"]').first().click();
  await expect(page.locator('h1')).toContainText(/anniversary/i);
  await main(page).locator('a[href^="/product/"]').first().click();
  await expect(page).toHaveURL(/\/product\//);
  await expect(page.locator('[data-cta="product_commission_button"]')).toBeVisible();
  const name = await page.locator('h1').innerText();
  const { number, text } = await whatsappMessage(page.locator('[data-cta="product_commission_button"]'));
  expect(number).toBe(STUDIO);
  expect(text).toContain(name.trim());
});

test('UAT-02 custom order: the brief arrives in WhatsApp complete', async ({ page }) => {
  await page.goto('/');
  await rejectCookies(page);
  await main(page).getByRole('link', { name: 'Commission a piece' }).first().click();
  await expect(page).toHaveURL(/\/commission/);
  const form = page.locator('#start');
  await expect(form.locator('input, textarea, select')).toHaveCount(0); // taps only, nothing to type
  for (const choice of ['Couple dolls', 'A parent', 'A friend', 'In a month or more']) await form.getByRole('button', { name: choice }).click();
  const { number, text } = await whatsappMessage(page.locator('[data-cta="commission_form"]'));
  expect(number).toBe(STUDIO);
  for (const part of ['Piece: Couple dolls', 'For: A friend', 'When: In a month or more']) expect(text).toContain(part);
  expect(text).not.toContain('A parent'); // the later tap replaces the earlier one
});

test('UAT-03 likes a piece but wants it changed', async ({ page }) => {
  await page.goto(PIECES.elephant);
  await rejectCookies(page);
  await page.getByRole('link', { name: 'Change the colours, size or design' }).click();
  await expect(page).toHaveURL(/\/commission\?piece=/);
  await expect(page.getByText(/Inspired by/)).toContainText('White Elephant');
  expect((await whatsappMessage(page.locator('[data-cta="commission_form"]'))).text).toContain('White Elephant');
  await page.getByRole('button', { name: 'Remove this piece from the brief' }).click();
  expect((await whatsappMessage(page.locator('[data-cta="commission_form"]'))).text).not.toContain('White Elephant');
});

test('UAT-04 buys two pieces online and pays', async ({ page, site, request }) => {
  const total = `₹${(await priceOf(request, PIECES.elephant) * 2).toFixed(2)}`;
  await page.goto(PIECES.elephant);
  await rejectCookies(page);
  await page.getByRole('button', { name: 'Increase quantity' }).click();
  await page.getByRole('button', { name: 'Add to bag' }).first().click();
  await expect(page.getByRole('button', { name: 'Added to bag' })).toBeVisible();
  await page.goto('/cart'); // a full reload: the bag must survive it
  await expect(page.getByText(total).first()).toBeVisible();
  await page.getByRole('button', { name: 'Continue to checkout' }).click();
  await expect(page).toHaveURL(/\/checkout/);
  await fillCheckout(page);
  await page.getByRole('button', { name: `Pay securely · ${total}` }).click();
  await expect(page).toHaveURL(/\/order-success/);
  await expect(page.getByRole('heading', { name: /Order Successful/ })).toBeVisible();

  const [order] = site.sent('/api/razorpay/create-order');
  expect(order.body.items[0]).toMatchObject({ quantity: 2 });
  expect(order.body.ageConfirmed).toBe(true);
  expect(order.body.customer).toMatchObject({ name: 'Test Shopper', pincode: '400001', city: 'Mumbai', state: 'Maharashtra' });
  expect(order.headers['x-checkout-token']).toBeTruthy();
  expect(site.sent('/api/razorpay/verify-payment')).toHaveLength(1);
  await page.goto('/cart');
  await expect(page.getByRole('heading', { name: 'A little empty, for now.' })).toBeVisible();
});

test('UAT-05 pays cash on delivery, delivery charge shown', async ({ page, site }) => {
  await addToBag(page, PIECES.cod);
  await page.goto('/checkout');
  await rejectCookies(page);
  await fillCheckout(page);
  await page.getByText('Cash on delivery', { exact: true }).first().click();
  await expect(page.getByText('₹60.00').first()).toBeVisible();
  await page.getByRole('button', { name: /Place COD order · ₹1059\.00/ }).click();
  await expect(page).toHaveURL(/\/order-success\?orderId=TEST-COD-1&paymentMethod=cod/);
  expect(site.sent('/api/orders/create-cod')).toHaveLength(1);
  expect(site.sent('/api/razorpay/create-order')).toHaveLength(0);
});

test('UAT-06 coupon: a wrong code explains itself, a right one lowers the total', async ({ page, request }) => {
  const price = await priceOf(request, PIECES.elephant);
  const reduced = `₹${(price - Math.floor(price * 0.1)).toFixed(2)}`;
  await addToBag(page, PIECES.elephant);
  await page.goto('/cart');
  await rejectCookies(page);
  await page.getByLabel('Have a coupon?').fill('nope');
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByText('Invalid coupon code')).toBeVisible();
  await page.getByLabel('Have a coupon?').fill('TEST10');
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByText(reduced)).toBeVisible();
  await page.getByRole('button', { name: 'Remove coupon' }).click();
  await expect(page.getByText(reduced)).toHaveCount(0);
});

test('UAT-07 changes their mind in the bag', async ({ page }) => {
  await addToBag(page, PIECES.elephant);
  await addToBag(page, PIECES.cod);
  await page.goto('/cart');
  await rejectCookies(page);
  await expect(page.getByText('2 items')).toBeVisible();
  await page.getByRole('button', { name: /^Remove .*Elephant/ }).click();
  await expect(page.getByText('1 item', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Increase quantity' }).click();
  await expect(page.getByText('2 items')).toBeVisible();
});

test('UAT-08 a sold-out piece becomes a commission, not a dead end', async ({ page }) => {
  await page.goto(PIECES.soldOut);
  await rejectCookies(page);
  await expect(main(page).getByText(/We can still make it for you by commission/)).toBeVisible();
  await expect(page.locator('#buy-now-btn')).toHaveCount(0);
  expect((await whatsappMessage(page.locator('[data-cta="product_commission_button"]'))).text).toContain('Moon');
});

test('UAT-09 buyer abroad is sent to WhatsApp, not to checkout', async ({ page }) => {
  await page.goto('/international');
  await rejectCookies(page);
  const link = main(page).locator('a[href*="wa.me"]').first();
  await expect(link).toBeVisible();
  expect((await whatsappMessage(link)).number).toBe(STUDIO);
});

test('UAT-10 company asks for a bulk quote', async ({ page, site }) => {
  await page.goto('/bulk-orders');
  await rejectCookies(page);
  await page.getByRole('button', { name: 'Send a bulk enquiry' }).click();
  await page.getByLabel('Your name *').fill('Test Buyer');
  await page.getByLabel('Email *', { exact: true }).fill('buyer@example.com');
  await page.getByLabel('Approximate quantity').fill('50 keychains');
  await page.getByLabel('What do you need? *').fill('Test enquiry for a gift box.');
  await page.getByRole('button', { name: 'Send by email' }).click();
  await expect(page.getByRole('button', { name: 'Send another enquiry' })).toBeVisible();
  expect(site.sent('/api/bulk-enquiry')[0].body).toMatchObject({ name: 'Test Buyer', quantity: '50 keychains' });
});

test('UAT-10b shop asks for a wholesale price in two taps', async ({ page }) => {
  await page.goto('/bulk-orders/wholesale');
  await rejectCookies(page);
  await page.getByRole('button', { name: 'Keychains from 40' }).click();
  await page.getByRole('button', { name: 'Soft toys from 20' }).click();
  await page.getByRole('button', { name: 'Soft toys from 20' }).click(); // changed their mind
  await page.getByRole('button', { name: 'About 100 pieces' }).click();
  const message = await whatsappMessage(page.getByRole('link', { name: 'Get my price on WhatsApp' }));
  expect(message.number).toBe(STUDIO);
  expect(message.text).toContain('Pieces: Keychains\nQuantity: About 100 pieces');
});

test('UAT-11 searches with a spelling mistake', async ({ page }) => {
  await page.goto('/');
  await rejectCookies(page);
  await page.getByRole('button', { name: 'Search products' }).click();
  await page.getByRole('searchbox', { name: 'Search products' }).fill('boquet');
  await expect(page.locator('#search-results [role=option]').first()).toContainText(/bouquet/i);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/product\//);
});

test('UAT-12 is comparing crochet with flowers and chocolates', async ({ page }) => {
  await page.goto('/');
  await rejectCookies(page);
  await main(page).getByRole('link', { name: 'Crochet or fresh flowers?' }).click();
  await expect(page.locator('h1')).toContainText('Crochet Gifts vs Flowers');
  await expect(page.getByRole('row', { name: /How soon/ })).toContainText('7 to 14 working days');
  await main(page).getByRole('link', { name: 'Commission a gift for one person' }).click();
  await expect(page).toHaveURL(/\/commission$/);
});

test('UAT-13 says no to analytics and is respected', async ({ page, context, site }) => {
  const google = [];
  context.on('request', (r) => { if (/google-analytics|googletagmanager/.test(r.url())) google.push(r.url()); });
  await page.goto('/');
  await rejectCookies(page);
  await page.goto(PIECES.elephant);
  await expect(page.getByRole('dialog', { name: 'Cookie choices' })).toHaveCount(0);
  expect(google).toEqual([]);
  // Even anonymous counts are off on this computer, so tests never skew them.
  expect(site.writes.filter((w) => w.path === '/api/analytics/track').every((w) => !w.body?.email && !w.body?.phone)).toBe(true);
  expect((await context.cookies()).filter((c) => /_ga|visitor|session_id/i.test(c.name))).toEqual([]);
});

test('UAT-14 uses only the keyboard to find and order a piece', async ({ page }) => {
  test.skip(isPhone(page), 'keyboards are for desktops');
  await page.goto(PIECES.elephant);
  await rejectCookies(page);
  const order = page.locator('[data-cta="product_commission_button"]');
  for (let i = 0; i < 60 && !(await order.evaluate((el) => el === document.activeElement)); i += 1) await page.keyboard.press('Tab');
  await expect(order).toBeFocused();
});
