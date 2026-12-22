// Speed on a simulated mid-range phone (4x slower processor, 4G). A lab
// number for spotting regressions, not what Google measures from real visitors.
import { test, expect, PIECES } from './fixtures.mjs';

test.describe.configure({ mode: 'serial' });

for (const path of ['/', PIECES.elephant, '/collections/bouquet', '/commission', '/gifts']) {
  test(`speed: ${path}`, async ({ page, context }) => {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 100, downloadThroughput: 9e6 / 8, uploadThroughput: 3e6 / 8 });
    const bytes = { script: 0, image: 0, all: 0 };
    const types = new Map();
    cdp.on('Network.responseReceived', (e) => types.set(e.requestId, e.type.toLowerCase()));
    cdp.on('Network.loadingFinished', (e) => { bytes.all += e.encodedDataLength; const t = types.get(e.requestId); if (t in bytes) bytes[t] += e.encodedDataLength; });
    await page.addInitScript(() => {
      window.__m = { lcp: 0, cls: 0, blocked: 0 };
      new PerformanceObserver((l) => l.getEntries().forEach((e) => { window.__m.lcp = e.startTime; window.__m.el = e.element?.outerHTML.slice(0, 70); })).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.__m.cls += e.value; })).observe({ type: 'layout-shift', buffered: true });
      new PerformanceObserver((l) => l.getEntries().forEach((e) => { window.__m.blocked += Math.max(0, e.duration - 50); })).observe({ type: 'longtask', buffered: true });
    });
    await page.goto(path, { waitUntil: 'load' });
    await page.waitForTimeout(2500);
    const m = await page.evaluate(() => window.__m);
    const kb = (n) => Math.round(n / 1024);
    console.log(`SPEED ${path} main content ${(m.lcp / 1000).toFixed(2)}s, movement ${m.cls.toFixed(3)}, blocked ${Math.round(m.blocked)}ms, scripts ${kb(bytes.script)}KB, photos ${kb(bytes.image)}KB, total ${kb(bytes.all)}KB, largest ${m.el}`);
    expect.soft(m.lcp, 'main content under 4 seconds').toBeLessThan(4000);
    expect.soft(m.cls, 'page does not jump').toBeLessThan(0.1);
  });
}
