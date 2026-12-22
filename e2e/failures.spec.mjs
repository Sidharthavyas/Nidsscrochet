// What happens when things go wrong at checkout, where mistakes cost money.
import { test, expect, PIECES } from './fixtures.mjs';
import { fillCheckout } from './checkout.mjs';

test.beforeEach(async ({ page }) => {
  await page.goto(PIECES.cod);
  await page.getByRole('button', { name: 'Reject analytics' }).click();
  await page.locator('main').getByRole('button', { name: 'Add to bag' }).first().click();
  await expect(page.getByRole('button', { name: 'Added to bag' })).toBeVisible();
  await page.goto('/checkout');
  await expect(page.getByLabel('Full name *')).toBeVisible();
});

const pay = (page) => page.getByRole('button', { name: /Pay securely/ });
const banner = (page) => page.locator('main [role=alert]');

test('each missing detail is explained and nothing is sent', async ({ page, site }) => {
  const steps = [
    [/enter your name/, () => page.getByLabel('Full name *').fill('Test Shopper')],
    [/valid email/, () => page.getByLabel('Email address *').fill('shopper@example.com')],
    [/house, building and street/, () => page.getByLabel(/^House, building/).fill('Flat 1, Test Road')],
    [/6-digit PIN/, () => page.getByLabel('PIN code *').fill('400001')],
    [/enter your city/, () => page.getByLabel('City *').fill('Mumbai')],
    [/choose your state/, () => page.getByLabel('State *').selectOption('Maharashtra')],
    [/10-digit phone/, () => page.getByLabel('Phone number *').fill('9000000000')],
    [/18 or older/, () => page.getByLabel(/I am 18 or older/).check()],
  ];
  for (const [message, fix] of steps) {
    await pay(page).click();
    await expect(banner(page)).toContainText(message);
    await expect(banner(page), 'the message can be seen').toBeInViewport();
    await fix();
  }
  expect(site.sent('/api/razorpay/create-order')).toHaveLength(0);
});

test('a double tap on Pay makes one order', async ({ page, site }) => {
  await fillCheckout(page);
  site.fake('/api/razorpay/create-order', async () => { await new Promise((r) => setTimeout(r, 600)); return site.json({ orderId: 'order_TEST', amount: 100, currency: 'INR' }); });
  await pay(page).dblclick();
  await expect(page).toHaveURL(/\/order-success/);
  expect(site.sent('/api/razorpay/create-order')).toHaveLength(1);
});

test('closing the payment window keeps the bag and cancels the order', async ({ page, site }) => {
  await fillCheckout(page);
  await page.evaluate(() => { window.__razorpay = 'dismiss'; });
  await pay(page).click();
  await expect.poll(() => site.sent('/api/orders/cancel').length).toBe(1);
  await page.evaluate(() => { window.__razorpay = 'pay'; });
  await expect(pay(page)).toBeEnabled();
  await pay(page).click();
  await expect(page).toHaveURL(/\/order-success/);
  const tokens = site.sent('/api/razorpay/create-order').map((o) => o.headers['x-checkout-token']);
  expect(new Set(tokens).size, 'the second try is a new order').toBe(2);
});

test('a declined card is explained and can be tried again', async ({ page, site }) => {
  await fillCheckout(page);
  await page.evaluate(() => { window.__razorpay = 'fail'; });
  await pay(page).click();
  await expect(banner(page)).toContainText('Test card declined');
  await expect(banner(page)).toBeInViewport();
  await expect(pay(page)).toBeEnabled();
  expect(site.sent('/api/orders/cancel')).toHaveLength(1);
});

test('losing the internet does not create two orders on retry', async ({ page, site }) => {
  await fillCheckout(page);
  site.fake('/api/razorpay/create-order', () => 'offline');
  await pay(page).click();
  await expect(banner(page)).toBeVisible();
  await expect(page.getByLabel('Full name *')).toHaveValue('Test Shopper');
  site.fake('/api/razorpay/create-order', () => site.json({ orderId: 'order_TEST', amount: 100, currency: 'INR' }));
  await pay(page).click();
  await expect(page).toHaveURL(/\/order-success/);
  const tokens = site.sent('/api/razorpay/create-order').map((o) => o.headers['x-checkout-token']);
  expect(tokens[0], 'same token, so the server sees one order').toBe(tokens[1]);
});

test('paid but not confirmed: told not to pay again', async ({ page, site }) => {
  await fillCheckout(page);
  site.fake('/api/razorpay/verify-payment', () => site.json({ error: '' }, 500));
  await pay(page).click();
  await expect(banner(page)).toContainText(/do not pay again/i);
  await expect(page).toHaveURL(/\/checkout/);
});

test('checkout with an empty bag goes back to the bag', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('guestCart', '[]'));
  await page.goto('/checkout');
  await expect(page).toHaveURL(/\/cart/);
});

test('a damaged saved bag does not break the site', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('guestCart', '{not json'));
  await page.goto('/cart');
  await expect(page.getByRole('heading', { name: 'A little empty, for now.' })).toBeVisible();
});

test('a piece added before the saved bag has loaded is not lost', async ({ page }) => {
  // The bag already holds the bouquet. Hold up its price check, add another piece meanwhile.
  await page.route('**/api/products?id=*', async (route) => { await new Promise((r) => setTimeout(r, 2500)); await route.continue(); });
  await page.goto(PIECES.elephant);
  await page.locator('main').getByRole('button', { name: 'Add to bag' }).first().click();
  await page.waitForTimeout(3500);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('guestCart')).map((item) => item.quantity));
  expect(saved).toEqual([1, 1]);
});
