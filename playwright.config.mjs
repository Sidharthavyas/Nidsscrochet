// Browser tests against a production build on this computer. See e2e/README.md.
import { defineConfig } from '@playwright/test';

export const PORT = 3123;

const phone = { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
const desktop = { viewport: { width: 1280, height: 800 } };

export default defineConfig({
  testDir: './e2e',
  outputDir: './e2e/results',
  fullyParallel: true,
  workers: 4,
  timeout: 45_000,
  expect: { timeout: 8_000 },
  reporter: [['list'], ['json', { outputFile: 'e2e/results.json' }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel: 'chrome',
    // The local build uses a dummy Clerk key whose script our CSP rightly
    // blocks. The CSP header itself is checked in security.spec.mjs.
    bypassCSP: true,
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'site', testMatch: /(site|security)\.spec\.mjs/ },
    { name: 'phone', testMatch: /(ui|a11y|uat|failures)\.spec\.mjs/, use: phone },
    { name: 'desktop', testMatch: /(ui|a11y|uat|failures)\.spec\.mjs/, use: desktop },
    { name: 'speed', testMatch: /speed\.spec\.mjs/, use: phone, dependencies: ['site', 'phone', 'desktop'] },
  ],
});
