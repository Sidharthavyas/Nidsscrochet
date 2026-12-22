// Automatic WCAG 2.2 A/AA checks (axe). They catch perhaps a third to a half of
// real problems, so a pass is not a certificate.
import AxeBuilder from '@axe-core/playwright';
import { test, expect, PAGES, rejectCookies } from './fixtures.mjs';

for (const path of PAGES) {
  test(`accessibility: ${path}`, async ({ page }) => {
    await page.goto(path);
    await rejectCookies(page);
    await page.waitForTimeout(700); // entrance fades finish
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 4).map((n) => `${n.target.join(' ')} ${(n.any[0]?.message || '').slice(0, 130)}`).join(' | ')}`)).toEqual([]);
  });
}

test('keyboard: focus is always visible on the homepage', async ({ page }) => {
  await page.goto('/');
  await rejectCookies(page);
  const invisible = [];
  for (let i = 0; i < 20; i += 1) {
    await page.keyboard.press('Tab');
    const bad = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const s = getComputedStyle(el);
      const shown = (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none';
      return shown ? null : (el.getAttribute('aria-label') || el.textContent.trim() || el.tagName).slice(0, 40);
    });
    if (bad) invisible.push(bad);
  }
  expect(invisible).toEqual([]);
});
