import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { MACHINES } from '../lib/catalog';

// Replaces the one-off round-1 image test (docs/product-image-round1/), which
// compared against a commit that is no longer in this repository. These are the
// invariants from it that still hold for any catalogue.
const file = (path: string) => join(process.cwd(), 'public', path);
const sha = (path: string) => createHash('sha256').update(readFileSync(file(path))).digest('hex');

test('every machine has a cover image that leads its gallery', () => {
  assert.ok(MACHINES.length > 0);
  for (const m of MACHINES) {
    assert.ok(m.image, `${m.slug}: no cover image`);
    assert.ok(m.gallery.length > 0, `${m.slug}: empty gallery`);
    assert.equal(m.gallery[0], m.image, `${m.slug}: gallery does not start with the cover`);
  }
});

test('every gallery image exists and appears once, by path and by content', () => {
  for (const m of MACHINES) {
    assert.equal(new Set(m.gallery).size, m.gallery.length, `${m.slug}: repeated path`);
    for (const path of m.gallery) assert.ok(existsSync(file(path)), `${m.slug}: missing ${path}`);
    const hashes = m.gallery.map(sha);
    assert.equal(new Set(hashes).size, hashes.length, `${m.slug}: two gallery files are byte-identical`);
  }
});
