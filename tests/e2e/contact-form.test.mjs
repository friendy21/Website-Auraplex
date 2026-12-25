// The contact form must accept a message with the optional phone left blank (it once rejected it).
// It submits a real lead to the local server, so run that server with a stand-in mail service
// (RESEND_BASE_URL pointing at a local mock) or without RESEND_API_KEY: either way the form must not
// complain about the phone field.
import assert from 'node:assert/strict';
import test from 'node:test';
import { BASE, SKIP, launch, phonePage, sleep } from './helpers.mjs';

const FIELDS = { name: 'Test Visitor', email: 'test.visitor@example.com', message: 'We need a labeller for round bottles.' };

for (const locale of ['en', 'ms', 'zh']) {
  test(`${locale} contact form: blank phone passes validation`, { skip: SKIP, timeout: 60_000 }, async () => {
    const browser = await launch();
    try {
      const page = await phonePage(browser, 390);
      await page.goto(`${BASE}/${locale}/contact`, { waitUntil: 'load', timeout: 45_000 });
      await sleep(800);
      const form = await page.evaluateHandle(() =>
        [...document.querySelectorAll('main form')].find((f) => f.querySelector('[name="email"]') && f.querySelector('[name="message"]')),
      );
      assert.ok(form.asElement(), 'contact form found');
      for (const [name, value] of Object.entries(FIELDS)) {
        const field = await form.asElement().$(`[name="${name}"]`);
        await field.type(value);
      }
      const phone = await form.asElement().$('[name="phone"]');
      if (phone) assert.equal(await phone.evaluate((e) => e.value), '', 'phone left blank');
      await form.asElement().evaluate((f) => f.querySelector('[type=submit]').click());

      // Wait for the server's answer: a success panel replaces the form, or an error appears.
      let outcome = null;
      for (let t = 0; t < 80 && !outcome; t++) {
        await sleep(150);
        outcome = await page.evaluate(() => {
          const f = [...document.querySelectorAll('main form')].find((x) => x.querySelector('[name="message"]'));
          if (!f) return { done: true, invalid: [] };
          const invalid = [...f.querySelectorAll('[aria-invalid=true]')].map((i) => i.name);
          const alert = f.querySelector('[role=alert]')?.textContent?.trim() ?? '';
          return invalid.length || alert ? { done: false, invalid, alert } : null;
        });
      }
      assert.ok(outcome, 'the form answered within 12 s');
      assert.ok(!outcome.invalid.includes('phone'), `phone was not marked invalid: ${JSON.stringify(outcome)}`);
      assert.deepEqual(outcome.invalid, [], `no field marked invalid: ${JSON.stringify(outcome)}`);
      assert.deepEqual(page.errors, []);
    } finally {
      await browser.close();
    }
  });
}
