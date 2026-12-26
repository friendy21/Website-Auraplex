# Auraplex — Master Plan

_Last updated 26 December 2026. Replaces the June 2026 remediation plan (Sanity, 30 machines), which no longer matches the code._

## Where things stand
- **Site:** www.auraplex.info, Next.js 16 (Cache Components), next-intl in English, Malay and Chinese. Deployed by `.github/workflows/deploy.yml` to the Nomad host, with a post-deploy smoke test.
- **Catalogue:** 28 machines in `lib/catalog.ts`, with Malay and Chinese names in `lib/catalog-i18n.ts`.
- **Content admin:** the Payload CMS (`auraplex-cms` repo) is optional. With `CMS_URL` unset or the admin down, the site serves its built-in content (`lib/content/*`). Sanity is gone. See "Content admin (CMS)" below.
- **AI chat and Machine Finder:** answer from the site's own text first (`lib/ai-answer.ts`, `lib/machine-recommend.ts`). The self-hosted model behind `chat-api` (Ollama) may only reword a "closest match" answer, and its reply must pass the output guards. See `docs/ai-master-plan.md` and `docs/ai-assistant-guidelines.md`.
- **Checks:**
  - CI runs `typecheck`, `lint`, `npm test`, `npm run check:ai` and `npm run eval:ai -- --fixture`.
  - Browser checks run against a local server: `E2E_BASE=http://127.0.0.1:3000 npm run test:e2e`. They cover sideways scroll at 320/360/375 px and the contact form with a blank phone.

## Content admin (CMS)
- **Current state:** the admin at admin.auraplex.info is empty until `npm run seed:cms` copies the 28 machines, 9 news posts, 8 guides, business details and photos in. Business details (phones, address, hours, social links) already come from the admin whenever it answers.
- **Go-live switch:** Business details → "Show admin content on the website" (`contentLive`). Until it is ticked, machines, news and guides come from the built-in content. The seed ticks it as its very last step, only if everything else succeeded (`--no-go-live` skips that). Unticking it switches the site back to the built-in content within seconds. Once ticked, an empty published list is shown as empty; only an unreachable admin falls back (last good copy, then built-in).
- **Also in the admin now:** a labelling type per machine (groups new machines on the labelling hub and type pages), per-photo alt text in all three languages, and versioned photo URLs, so a replaced photo is never served from cache.
- **Still code-only:** labeller type landing page copy, page text (buttons, headings, home headline), testimonials, client logos and the WhatsApp number.
- **Not done (follow-ups):**
  - Site search (Pagefind) is built from the built-in content at build time, so admin-only content is not searchable.
  - No real draft preview. "View on site" shows the published page; a never-published page is a 404.
  - The website's last good copy of admin content lives in memory. A website deploy or restart while the admin is down shows the built-in content, so hold website deploys during an admin outage.
  - `refresh-content` runs once per allocation. A crash restart of the `next` task alone does not re-run it; a variable change needs `nomad alloc restart -all-tasks`. A start-up wrapper in the image would cover crashes.
  - Changing a published slug has no redirect from the old URL (only Admins can change it now).
  - `npm run posters` reads only the built-in catalogue, so videos added in the admin get no local poster.
  - Backups sit on the same disk as the data; nothing copies them off the server yet.

## Audit packages (December 2026 audit)
**Done and live in earlier rounds:** the main work of 01–12, 14–18, 20–22, 24 and 26, including the labeller type pages, the share cards and the icons. One known leftover: /2026 still hard-codes its stat numbers (5 exhibitions, 14 states, 0 outsourced controls), which wait on owner question 7.

**Done in this round:**
- **13:** English copy. Stale years, competitor jabs, "Coffee's on us", the dead auraplex.com.my line and placeholder news text are gone.
- **19:** Case studies and news. Case-study slugs return 404, `/case-studies` is noindex and out of the sitemap, milestones come from the news posts, and the award and July 2024 posts no longer contradict their photos.
- **23:** Privacy and terms. The processors, cookies and analytics are described as they really are.
- **25:** `lang="zh-Hans"` on Chinese pages. The skip-link target already had focus.
- **28:** Unit and AI checks run in CI, and the browser tests were added. The browserslist is already Next's default.
- **29:** Nine dead components removed. The configurator returns 404 until a 3D model exists. The one-off round-1 image test was replaced by `tests/catalog-images.test.ts` (cover leads the gallery; every file exists once).

**Follow-up sweep (26 December 2026), three fresh reviews (SEO, runtime, phone/a11y) plus a live link crawl:**
- **SEO:**
  - Machine pages no longer emit a Product entity without a price (Google rejects Product without offers/review/rating).
  - The 1-700 hotline stays in local form in JSON-LD.
  - Breadcrumbs and the catalogue ItemList are localised, `og:locale:alternate` is added, and unknown slugs use the not-found metadata.
  - Privacy and terms canonicalise to `/en` and only the English pages are in the sitemap (188 URLs).
  - The language switcher is real links.
- **Runtime:**
  - Text is cut by code point before encoding for WhatsApp (an emoji at the cut crashed the page).
  - The Machine Finder clears an old card after a "no match" answer, and Resend calls time out after 10 s.
  - Chat knowledge no longer pins a CMS fallback for an hour.
  - The news CTA link is normalised, a "%" in a media name no longer returns 500, and the marquee lean works after client navigation.
- **Phone/a11y:**
  - The Chinese closing headline wraps, /services steps unstick on short screens, and the /products filter bar lets go after the grid.
  - Phones no longer preload the desktop hero image, and the background video is out of the Tab order.
  - Pause buttons were added to the 3D carousel, the /products ticker and the /2026 marquee. The carousel turns a focused card to the front, and machine names show on touch.
  - The filter count is announced, gallery thumbnails don't flicker, and spec labels are row headers.

**Third sweep (26 December 2026):**
- **Contact details:** the address and phones in the footer, About, the labelling hub, privacy and terms now come from the admin's Business details.
- **News:** English fallback text in CMS news is marked `lang="en"`.
- **Malay and Chinese copy:** a native-language review fixed 17 issues, including:
  - "自动化标准" should be "自动化程度"
  - the Machine Finder is called 机型推荐 everywhere
  - 正反面 is the term for front-and-back labelling
  - full-width brackets in Chinese text
  - "mesin pelabel" is the Malay term in body text
  - "Pengedapan pek & beg"
  - "Pelabelan" as the category name
  - 平台调平 for printer bed levelling
- **Left for the owner:** the Malay security-seal page uses "seal" rather than the formal "meterai". It may be the search phrase people use, so it was not changed.
- **Lighthouse (phone, live):** accessibility, best practices and SEO are 100 on all 7 pages tested. Performance is 85–98 (LCP 1.2–1.9 s, CLS 0). /zh spends about 200–300 ms more on layout than /en. Testing showed that none of the Chinese CSS rules (balance, line-break, letter-spacing) is the cause; it is the cost of Chinese text layout itself.

**Still open:**
- **27:** Deepen the 8 guides to 1,200+ words, with a table, a checklist, an FAQ and a named author. This needs the owner's input, and price ranges for a price guide.
- **25 (part):** JetBrains Mono versus a system monospace font. This waits on decision D19.

## Owner questions (needed to finish the content work)
1. SSM company registration number, and the named data-protection contact for the privacy page.
2. The innovation award: its exact title, organiser, event and date, and a photo of the award itself.
3. July 2024: was it Metaltech, or the 35th MIMF (11–13 July)? Are the 2022 and 2023 dates right? Is a MIMF 2025 post wanted?
4. Written permission for each client logo (Honda, Perodua, SIRIM, FGV, PentaMaster, EcoWorld, Schmaco, Hextar). The logo wall stays up until then.
5. Evidence for claims the site still makes: the 30–250 mm container range, CE and SIRIM documents, two-year warranty with plans up to five years, 4-week and 8–12-week lead times, 1-day and 3-day quotes, overnight parts, and replies within the hour on WhatsApp.
6. Is there a factory-tour schedule?
7. On /2026: the true exhibition count, "14 states served", "0 outsourced controls", and the export markets shown.
8. Do you sell MES/SCADA and 3D scanning?
9. Interns: "6–8 per year" or "two per month"?
10. May the "2026 Review" nav label be renamed (D18)?
11. Does chat-api / Ollama keep conversation text, and for how long? Is the WAHA WhatsApp bridge in use? This is for the privacy page.
12. Counsel review and Malay/Chinese translations of the privacy and terms pages.
13. A correct photo for the Flat Labelling Machine. What does "V2" change? Is the Vertical Wrap-Around semi- or fully automatic?
