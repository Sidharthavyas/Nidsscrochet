// Layout and usability on every kind of page, phone and desktop.
import { test, expect, PAGES, PIECES, isPhone, rejectCookies } from './fixtures.mjs';

// The hero button changes its words while monthly commission places are showing.
const HERO_COMMISSION = /^(Commission a piece|Reserve |Join the waiting list)/;

for (const path of PAGES) {
  test(`layout: ${path}`, async ({ page }) => {
    await page.goto(path);
    await rejectCookies(page);

    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toBeVisible();
    await expect(page).toHaveTitle(/\S{3,}/);

    // Every photo must load once it is scrolled to (they are lazy).
    await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
    await expect.poll(() => page.evaluate(() => {
      const waiting = [...document.images].filter((img) => img.checkVisibility() && !(img.complete && img.naturalWidth > 0));
      waiting[0]?.scrollIntoView({ block: 'center' });
      return waiting.map((img) => img.src);
    }), { timeout: 25_000, intervals: [150] }).toEqual([]);

    const problems = await page.evaluate(() => {
      const width = document.documentElement.clientWidth;
      const inScroller = (el) => { for (let p = el.parentElement; p; p = p.parentElement) if (/auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowX)) return true; return false; };
      const visible = [...document.querySelectorAll('main *, footer *')].filter((el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
      return {
        sidewaysScroll: document.documentElement.scrollWidth - width,
        offScreen: visible.filter((el) => { const r = el.getBoundingClientRect(); return r.width > 1 && r.right > width + 1 && !inScroller(el); }).map((el) => el.outerHTML.slice(0, 90)),
        tinyText: visible.filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(el).fontSize) < 10).map((el) => el.textContent.trim().slice(0, 40)),
      };
    });
    expect(problems).toEqual({ sidewaysScroll: 0, offScreen: [], tinyText: [] });
  });
}

test('phones: fields use 16px text, so iPhones do not zoom in', async ({ page }) => {
  test.skip(!isPhone(page), 'phones only');
  for (const path of ['/commission', '/bulk-orders']) {
    await page.goto(path);
    const small = await page.evaluate(() => [...document.querySelectorAll('main input:not([type=checkbox]):not([type=radio]), main textarea, main select')]
      .filter((el) => parseFloat(getComputedStyle(el).fontSize) < 16).map((el) => `${el.tagName} ${el.placeholder || ''} ${getComputedStyle(el).fontSize}`));
    expect(small, path).toEqual([]);
  }
});

test('phones: main buttons are at least 44px tall and on the first screen', async ({ page }) => {
  test.skip(!isPhone(page), 'phones only');
  for (const [path, name] of [['/', HERO_COMMISSION], [PIECES.elephant, 'Order on WhatsApp']]) {
    await page.goto(path);
    const box = await page.locator('main').getByRole('link', { name }).first().boundingBox();
    expect(box.height, name).toBeGreaterThanOrEqual(44);
    expect(box.y + box.height, `${name} is on the first screen`).toBeLessThanOrEqual(812);
  }
});

test('phones: the sticky order bar appears once the buttons scroll away', async ({ page }) => {
  test.skip(!isPhone(page), 'phones only');
  await page.goto(PIECES.elephant);
  await rejectCookies(page);
  const bar = page.locator('[data-cta="product_sticky_whatsapp"]');
  await expect(bar).not.toBeInViewport();
  await page.locator('#product-faq-heading').scrollIntoViewIfNeeded();
  await expect(bar).toBeInViewport();
});

test('menu opens, links work and it closes again', async ({ page }) => {
  await page.goto('/');
  await rejectCookies(page);
  if (isPhone(page)) {
    await page.getByRole('button', { name: 'Open menu' }).click();
    await expect(page.locator('#mobile-navigation')).toBeVisible();
    await page.locator('#mobile-navigation').getByRole('link', { name: 'Gifts' }).click();
  } else {
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Gifts' }).click();
  }
  await expect(page).toHaveURL(/\/gifts$/);
  await expect(page.locator('#mobile-navigation')).toHaveCount(0);
});

test('today\'s hero photo shows and opens its piece', async ({ page }) => {
  await page.goto('/');
  await rejectCookies(page);
  const hero = page.locator('main section').first().locator('a[href^="/product/"]');
  const href = await hero.getAttribute('href');
  await hero.click();
  await expect(page).toHaveURL(new RegExp(`${href}$`));
});

test('photo gallery opens and closes with the keyboard', async ({ page }) => {
  await page.goto(PIECES.elephant);
  await rejectCookies(page);
  await page.getByRole('button', { name: /in gallery/ }).click();
  const gallery = page.getByRole('dialog', { name: 'Product image gallery' });
  await expect(gallery).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Escape');
  await expect(gallery).toHaveCount(0);
});

test('a hint opens WhatsApp with the piece and no phone number', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { value: undefined });
    window.open = (url) => { window.openedUrl = url; };
  });
  await page.goto(PIECES.elephant);
  await rejectCookies(page);
  await page.getByRole('button', { name: 'Send them a hint' }).click();
  const url = new URL(await page.evaluate(() => window.openedUrl));
  expect(url.origin + url.pathname).toBe('https://wa.me/');
  expect(url.searchParams.get('text')).toContain(`${PIECES.elephant}?utm_source=hint`);
});

test('works at 200% zoom size (640px) and on a small 320px phone', async ({ page }) => {
  for (const width of [320, 640, 768, 1024]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ['/', '/commission', PIECES.elephant, '/gifts', '/guides/crochet-gifts-vs-other-gifts']) {
      await page.goto(path);
      const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(extra, `${path} at ${width}px`).toBe(0);
    }
  }
});

test('phone homepage: headline first, framed photo, nothing over the buttons', async ({ page }) => {
  test.skip(!isPhone(page), 'phones only');
  await page.goto('/');
  await rejectCookies(page);
  const box = (locator) => locator.boundingBox();
  const main = page.locator('main');
  const heading = await box(main.locator('h1'));
  const photo = await box(main.locator('section').first().locator('img'));
  const commission = await box(main.getByRole('link', { name: HERO_COMMISSION }).first());
  const gift = await box(main.getByRole('link', { name: 'Find a gift' }).first());
  expect(heading.y).toBeLessThan(photo.y);
  expect(photo.x).toBeGreaterThan(8);
  expect(photo.y).toBeLessThan(commission.y);
  // One row, or the gift link under the wider button while monthly places show.
  if (await page.locator('[data-hero-actions][data-places]').count()) expect(gift.y).toBeGreaterThanOrEqual(commission.y + commission.height);
  else expect(Math.abs(commission.y - gift.y)).toBeLessThan(2);
  const float = page.locator('[data-cta="floating_button"]');
  await expect(float).toBeHidden();
  await page.evaluate(() => window.scrollTo(0, 1500));
  await expect(float).toBeVisible();
});
