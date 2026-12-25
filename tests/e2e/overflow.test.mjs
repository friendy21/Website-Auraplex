// No page may scroll sideways on small phones, at any point while scrolling down.
import assert from 'node:assert/strict';
import test from 'node:test';
import { BASE, SKIP, launch, phonePage, sleep } from './helpers.mjs';

const WIDTHS = [320, 360, 375];
const PATHS = ['/en', '/ms', '/zh', '/en/products', '/en/products/top-labelling-machine', '/en/about', '/en/contact', '/en/2026'];

test('no sideways scroll on small phones', { skip: SKIP, timeout: 240_000 }, async () => {
  const browser = await launch();
  const problems = [];
  try {
    for (const width of WIDTHS) {
      for (const path of PATHS) {
        const page = await phonePage(browser, width);
        await page.goto(BASE + path, { waitUntil: 'load', timeout: 45_000 });
        await sleep(600);
        // Scroll through the page: scroll-driven sections can push content out only part-way down.
        const widest = await page.evaluate(async () => {
          const wait = (ms) => new Promise((r) => setTimeout(r, ms));
          let max = document.documentElement.scrollWidth;
          const end = document.documentElement.scrollHeight;
          for (let y = 0; y <= end; y += Math.round(innerHeight * 0.8)) {
            scrollTo(0, y);
            await wait(80);
            max = Math.max(max, document.documentElement.scrollWidth);
          }
          return max;
        });
        if (widest > width) problems.push(`${path} at ${width}px is ${widest}px wide`);
        if (page.errors.length) problems.push(`${path} at ${width}px: ${page.errors[0]}`);
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
  assert.deepEqual(problems, []);
});
