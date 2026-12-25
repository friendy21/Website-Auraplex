# Auraplex — Master Plan

_Last updated 26 December 2026. Replaces the June 2026 remediation plan (Sanity, 30 machines), which no longer matches the code._

## Where things stand
- **Site:** www.auraplex.info, Next.js 16 (Cache Components), next-intl in English, Malay and Chinese. Deployed by `.github/workflows/deploy.yml` to the Nomad host, with a post-deploy smoke test.
- **Catalogue:** 28 machines in `lib/catalog.ts`, with Malay and Chinese names in `lib/catalog-i18n.ts`.
- **Content admin:** the Payload CMS (`auraplex-cms` repo) is optional. With `CMS_URL` unset or the admin down, the site serves its built-in content (`lib/content/*`). Sanity is gone.
- **AI chat and Machine Finder:** answer from the site's own text first (`lib/ai-answer.ts`, `lib/machine-recommend.ts`). The self-hosted model behind `chat-api` (Ollama) may only reword a "closest match" answer, and its reply must pass the output guards. See `docs/ai-master-plan.md` and `docs/ai-assistant-guidelines.md`.
- **Checks:**
  - CI runs `typecheck`, `lint`, `npm test`, `npm run check:ai` and `npm run eval:ai -- --fixture`.
  - Browser checks run against a local server: `E2E_BASE=http://127.0.0.1:3000 npm run test:e2e`. They cover sideways scroll at 320/360/375 px and the contact form with a blank phone.

## Audit packages (December 2026 audit)
**Done and live in earlier rounds:** the main work of 01–12, 14–18, 20–22, 24 and 26, including the labeller type pages, the share cards and the icons. One known leftover: /2026 still hard-codes its stat numbers (5 exhibitions, 14 states, 0 outsourced controls), which wait on owner question 7.

**Done in this round:**
- **13:** English copy. Stale years, competitor jabs, "Coffee's on us", the dead auraplex.com.my line and placeholder news text are gone.
- **19:** Case studies and news. Case-study slugs return 404, `/case-studies` is noindex and out of the sitemap, milestones come from the news posts, and the award and July 2024 posts no longer contradict their photos.
- **23:** Privacy and terms. The processors, cookies and analytics are described as they really are.
- **25:** `lang="zh-Hans"` on Chinese pages. The skip-link target already had focus.
- **28:** Unit and AI checks run in CI, and the browser tests were added. The browserslist is already Next's default.
- **29:** Nine dead components removed. The configurator returns 404 until a 3D model exists.

**Still open:**
- **27:** Deepen the 8 guides to 1,200+ words, with a table, a checklist, an FAQ and a named author. This needs the owner's input, and price ranges for a price guide.
- **25 (part):** JetBrains Mono versus a system monospace font. This waits on decision D19.
- `tests/product-image-round1.test.ts` is a one-off from an old image change: it expects 30 machines and a commit that isn't in this repo. Delete it, or rewrite it for the current catalogue.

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
