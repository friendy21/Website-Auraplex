// Shared set-up for the browser tests. They run against a LOCAL server only:
//   E2E_BASE=http://127.0.0.1:3000 CHROME_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe" npm run test:e2e
// The tests are skipped when E2E_BASE is not set, so `node --test` stays green on a machine without a server.
import { existsSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

export const BASE = process.env.E2E_BASE ?? '';
export const SKIP = BASE ? false : 'set E2E_BASE to a local server, e.g. http://127.0.0.1:3000';

if (BASE && !/^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(BASE)) {
  // The form test submits a real lead; never point it at the live site.
  throw new Error(`E2E_BASE must be a local server, got ${BASE}`);
}

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);

export async function launch() {
  const executablePath = CHROME_CANDIDATES.find((p) => existsSync(p));
  if (!executablePath) throw new Error('No Chrome found: set CHROME_PATH');
  return puppeteer.launch({ executablePath, headless: true, args: ['--no-first-run', '--disable-gpu'] });
}

/** A phone-sized page with animations ON (headless Chrome otherwise reports reduced motion). */
export async function phonePage(browser, width, height = 780) {
  const page = await browser.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(String(e).slice(0, 200)));
  await page.setViewport({ width, height, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
  return page;
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
