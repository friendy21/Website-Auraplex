import assert from 'node:assert/strict';
import test from 'node:test';
import { intlPhone, telHref } from '../lib/content/business';
import { cmsList, mediaPath, photoAlts } from '../lib/content/cms';
import { labellingTypeOf } from '../lib/labelling-groups';

test('telHref keeps 1-300/1-700/1-800 numbers local, with or without +60', () => {
  assert.equal(telHref('1700-82-6502'), 'tel:1700826502');
  assert.equal(telHref('+60-1700-82-6502'), 'tel:1700826502');
  assert.equal(telHref('+60 1700 82 6502'), 'tel:1700826502');
  assert.equal(telHref('60-1700-82-6502'), 'tel:1700826502');
  assert.equal(telHref('+60 1300-88-1234'), 'tel:1300881234');
  assert.equal(telHref('1-800-88-1234'), 'tel:1800881234');
});

test('telHref sends ordinary numbers in international form', () => {
  assert.equal(telHref('+60-3-8940-7709'), 'tel:+60389407709');
  assert.equal(telHref('03-8940 7709'), 'tel:+60389407709');
  assert.equal(telHref('012-667 5762'), 'tel:+60126675762');
  // A +60 mobile that happens to start 13-00 is not a 1-300 number.
  assert.equal(telHref('+60 13-001 2345'), 'tel:+60130012345');
  assert.equal(telHref('+60 17-001 2345'), 'tel:+60170012345');
});

test('intlPhone drops a +60 typed in front of a 1-x00 number', () => {
  assert.equal(intlPhone('1700-82-6502'), '1700-82-6502');
  assert.equal(intlPhone('+60-1700-82-6502'), '1700-82-6502');
  assert.equal(intlPhone('+60 1800 88 1234'), '1800 88 1234');
  assert.equal(intlPhone('601700826502'), '1700826502');
  assert.equal(intlPhone('+60-3-8940-7709'), '+60-3-8940-7709');
  assert.equal(intlPhone('03-8940 7709'), '+60-3-8940 7709');
  assert.equal(intlPhone('+60 13-001 2345'), '+60 13-001 2345');
});

test('mediaPath puts the last-change time in the path', () => {
  const updatedAt = '2026-12-20T08:30:00.000Z';
  const v = Date.parse(updatedAt);
  assert.equal(mediaPath({ id: 1, filename: 'top-labeller.webp', updatedAt }), `/media/v${v}/top-labeller.webp`);
  // Encoded exactly once: a literal %20 in a stored name stays a literal.
  assert.equal(mediaPath({ id: 1, filename: 'Brochure%20cover.jpg', updatedAt }), `/media/v${v}/Brochure%2520cover.jpg`);
  assert.equal(mediaPath({ id: 1, filename: 'a b.jpg', updatedAt }), `/media/v${v}/a%20b.jpg`);
});

test('mediaPath falls back to the bare path without a usable updatedAt', () => {
  assert.equal(mediaPath({ id: 1, filename: 'x.jpg' }), '/media/x.jpg');
  assert.equal(mediaPath({ id: 1, filename: 'x.jpg', updatedAt: null }), '/media/x.jpg');
  assert.equal(mediaPath({ id: 1, filename: 'x.jpg', updatedAt: 'not a date' }), '/media/x.jpg');
  assert.equal(mediaPath({ id: 1, filename: null }), null);
  assert.equal(mediaPath(7), null);
  assert.equal(mediaPath(null), null);
});

test('photoAlts keys each photo by its mediaPath and keeps only filled languages', () => {
  const updatedAt = '2026-12-20T08:30:00.000Z';
  const cover = { id: 1, filename: 'a.jpg', updatedAt, alt: { en: 'Cover', ms: 'Kulit', zh: '' } };
  const second = { id: 2, filename: 'b.jpg', alt: 'Plain' };
  const bare = { id: 3, filename: 'c.jpg', alt: { en: null } };
  const alts = photoAlts([cover, second, bare, 4, null]);
  assert.deepEqual(alts, {
    [mediaPath(cover)!]: { en: 'Cover', ms: 'Kulit' },
    '/media/b.jpg': { en: 'Plain' },
  });
  assert.equal(photoAlts([bare, 5]), undefined);
});

test('cmsList treats an empty published list as a valid answer', async () => {
  const realFetch = globalThis.fetch;
  const realUrl = process.env.CMS_URL;
  process.env.CMS_URL = 'http://cms.test';
  try {
    globalThis.fetch = (async () => Response.json({ docs: [], totalDocs: 0 })) as typeof fetch;
    assert.deepEqual(await cmsList('news', {}), []);
    globalThis.fetch = (async () => new Response('down', { status: 503 })) as typeof fetch;
    await assert.rejects(cmsList('news', {}));
    globalThis.fetch = (async () => Response.json({ error: 'x' })) as typeof fetch;
    await assert.rejects(cmsList('news', {}));
  } finally {
    globalThis.fetch = realFetch;
    if (realUrl === undefined) delete process.env.CMS_URL;
    else process.env.CMS_URL = realUrl;
  }
});

test('labellingTypeOf: the code groups win for built-in slugs, else the admin type, else special', () => {
  assert.equal(labellingTypeOf({ slug: 'flat-labelling-machine', labellingType: 'wrap' }), 'top');
  assert.equal(labellingTypeOf({ slug: 'print-apply-labeller' }), 'printApply');
  assert.equal(labellingTypeOf({ slug: 'new-top-labeller-v3', labellingType: 'top' }), 'top');
  assert.equal(labellingTypeOf({ slug: 'new-mystery-labeller' }), 'special');
});
