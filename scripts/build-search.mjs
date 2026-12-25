/**
 * Builds the site-search index (public/pagefind) from the prerendered HTML.
 * Runs after `next build`: see "postbuild" in package.json.
 *
 * Pages marked noindex are left out: what we keep out of Google should not turn
 * up in our own search either. With the plain `pagefind --site` command every
 * machine appeared twice, the second time as its unfinished "Configure …" page.
 * What is indexed of a page is its <main>, see `data-pagefind-body` in
 * app/[locale]/layout.tsx.
 */
import { glob, readFile } from 'node:fs/promises';
import { close, createIndex } from 'pagefind';

const SITE = '.next/server/app';
const NOINDEX = /<meta name="robots" content="[^"]*noindex/;

const { index, errors } = await createIndex();
if (!index) throw new Error(`Pagefind did not start: ${errors.join('; ')}`);

let added = 0;
let skipped = 0;
for await (const file of glob('**/*.html', { cwd: SITE })) {
  const content = await readFile(`${SITE}/${file}`, 'utf8');
  if (NOINDEX.test(content)) {
    skipped += 1;
    continue;
  }
  const result = await index.addHTMLFile({ sourcePath: file.replaceAll('\\', '/'), content });
  if (result.errors.length) throw new Error(`${file}: ${result.errors.join('; ')}`);
  added += 1;
}
if (!added) throw new Error(`No pages found in ${SITE}. Run "next build" first.`);

const written = await index.writeFiles({ outputPath: 'public/pagefind' });
if (written.errors.length) throw new Error(written.errors.join('; '));
await close();
console.log(`Search index: ${added} pages, ${skipped} noindex pages left out.`);
