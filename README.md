# Auraplex — v2.0

Industrial-editorial website for Auraplex SDN BHD. Next.js 16, React 19, Tailwind v4, Motion 12, GSAP + Lenis, React Three Fiber, trilingual (EN/BM/ZH). Content is edited in a separate admin (Payload CMS, repo `friendy21/auraplex-cms`).

## Quickstart

```bash
pnpm install
cp .env.example .env.local      # fill in keys (all optional for local dev)
pnpm dev
```

Visit http://localhost:3000 — the proxy redirects to `/en`.

> The app runs without any keys: forms, the Machine Finder and the
> spec-sheet gate degrade gracefully when Resend / Vercel KV / Anthropic
> aren't configured, and without `CMS_URL` the built-in content is used
> (see "Runtime data" below).

## Structure

```
app/[locale]/        — App Router pages (en, ms, zh)
actions/             — React Server Actions (forms, AI machine finder)
components/          — primitives, sections, motion, three, forms, layout, providers
lib/                 — catalog, content (CMS reads), hooks (perf tier), models, seo, kv, news, guides, animations, utils, i18n
messages/            — i18n JSON (en/ms/zh — kept key-for-key in sync)
styles/              — globals.css with @theme tokens + view transitions
public/              — brand/, products/, clients/, exhibitions/, floor/  (models/ optional)
```

## Runtime data

Machines, news, guides and business details (phones, address, hours, social
links) are edited in the **content admin** — a separate Payload CMS app
(`friendy21/auraplex-cms`, `https://admin.auraplex.info/admin`). Pages read it
through **`lib/content/*`**, never directly:

- Each getter is `'use cache'` + `cacheTag('cms', …)` + `cacheLife('hours')`.
  On publish the admin calls `POST /api/revalidate` (bearer `REVALIDATE_SECRET`),
  so changes show within seconds without a rebuild.
- `CMS_URL` unset (builds, local dev) → the built-in content in
  `lib/catalog.ts`, `lib/news.ts`, `lib/guides.ts`, `lib/content/business.ts`.
  Admin unreachable → the last content it returned, retried every few minutes.
- Photos uploaded in the admin are served from this site at `/media/<file>`
  (`app/media/[...path]/route.ts`).
- `npm run seed:cms` copies the built-in content into the admin (safe to re-run).
- Interface text (`messages/*.json`), testimonials, client logos and the
  WhatsApp number are still edited in code.

## AI assistants

Two AI features talk to the self-hosted AI service (`chat-api`, not in this repo):
the floating **AI assistant** (`components/forms/auraplex-faq-chat.tsx`) and the
**Machine Finder** (`actions/machine-finder.ts`). On the website side:

- **Strict guardrails, enforced here in code** (`lib/ai-guardrails.ts`), not left to the
  AI's instructions: questions that try to override the rules or are unrelated to
  Auraplex never reach the model; any speed, price, delivery time, warranty or
  certification in an answer that the website does not itself state is removed; the
  chat widget goes through `/api/ai/chat` so this applies to it too (the AI service
  address is the server setting `CHAT_API_URL`); both features are rate-limited.
  `npm run check:ai` tests them. The instructions to give the AI service, and an
  acceptance test, are in [docs/ai-assistant-guidelines.md](docs/ai-assistant-guidelines.md).
  The plan for making the AI better (finding the right passages, choosing the model,
  leads, measuring) is in [docs/ai-master-plan.md](docs/ai-master-plan.md).
- **Every answer comes with a WhatsApp button** (`components/forms/whatsapp-cta.tsx`),
  pre-filled with the visitor's question or the machine just recommended — also
  on errors, so a failed request is never a dead end.
- **Every answer is followed by links to the matching pages of this site**, from
  `/api/site-search` (`lib/site-search.ts`), which searches the live content — pages,
  machines, guides, news, FAQs and contact details, in the visitor's language.
- **The whole site is available as reference material** for the AI service to ingest:
  - `/knowledge.json?locale=en|ms|zh|all` — one plain-text document per page, with its URL;
  - `/llms-full.txt?locale=en|ms|zh` — the same as a single Markdown file;
  - `/llms.txt` — the short map of the site.

  They are built from the same content as the pages (including what was last
  published in the content admin), about 55 KB of text per language. Point the AI
  service's ingestion at one of these URLs and re-run it after content changes.
- The Machine Finder sends the catalogue as currently published (`getMachines()`),
  not the built-in copy.
- If a Machine Finder request fails, the site retries once, shows the visitor a
  "Try again" button (a rate limit gets its own message), and logs the cause in the
  website's server log as `[machine-finder] attempt N: HTTP … / error`. Failure
  notices are never sent back to the AI as if it had said them.

## Stack notes

- **Tailwind v4** — CSS-first config in `styles/globals.css` using `@theme`. OKLCH tokens.
- **next-intl** — `/[locale]` segment with `en | ms | zh`. `proxy.ts` handles routing.
- **View Transitions API** — `viewTransitionName` on product images for the grid → detail shared-element morph.
- **Motion 12** — scroll-into-view reveals (`components/motion/reveal.tsx`, `useInView`), the animated product gallery, and UI micro-interactions. Reduced-motion aware.
- **GSAP + Lenis** — Lenis smooth scroll (`lenis-provider`) and pinned/scrubbed scroll sequences (`scroll-narrative`, `zoom-transition`, `horizontal-scroll`). Disabled under reduced motion.
- **Performance tiers** — `lib/hooks.ts` exposes `getPerfTier()` / `usePerfTier()` (`full | lite | minimal`) from reduced-motion + pointer + CPU/memory/Save-Data hints. Heavy effects (hero particle constellation, configurator post-processing) downgrade or switch off on phones / low-power devices.
- **R3F** — the product configurator at `/products/[slug]/configurator`. It loads `public/models/<slug>.glb` when present and otherwise shows a graceful "3D preview coming soon" placeholder (the CTA is hidden until a model exists). Lazy-loaded, mobile-gated, wrapped in an error boundary.
- **Content admin** — Payload CMS in its own repo and Nomad job; see "Runtime data".
- **Resend** — quote / contact / internship / spec-sheet confirmations + internal notifications.
- **Vercel KV** — lead storage and ticker counters.
- **Anthropic Claude** — Machine Finder, streamed via the Vercel AI SDK; parses a recommendation and links to the matching product.

## Assets to drop in (optional)

- `public/models/<slug>.glb` — per-machine 3D models (Draco-compressed). The configurator auto-detects and enables itself per slug. Filenames must match the catalogue slug.
- `public/specs/<slug>.pdf` — real spec sheets (the spec-sheet email currently links to the product page until these exist).
- Real photography for the 7 machines still without images (see `MASTER_PLAN.md` §11).

> OG images are generated dynamically by `/api/og` — there is **no** static
> `og/default.png` to supply. Fonts are configured in `styles/fonts.css`
> (currently Fraunces / JetBrains Mono as licensed stand-ins).

## Audit & roadmap

A full audit and phased remediation plan lives in **`MASTER_PLAN.md`**.
Phases 0–2 (crash fixes, form a11y/robustness, cleanup) are complete; the
remaining items are content/business decisions (production domain, the
homepage ticker stats, testimonials/client logos, case studies, legal review).

## Deploy

Self-hosted on HashiCorp Nomad, fronted by Apache APISIX and Cloudflare Tunnel.
See `deploy/website.nomad.hcl` for the job spec.

**Automatic:** every push to `main` runs `.github/workflows/deploy.yml` —
typecheck + lint on GitHub, then a self-hosted runner on the Nomad host
(labels `self-hosted`, `nomad`) builds `auraplex.local/website:<sha>` and runs
`nomad job run -var image=...`. A rollout that fails the `/en` health check is
reverted automatically. Runner prerequisites: Docker, the `nomad` CLI, and
optionally `NOMAD_ADDR` (repo variable, default `http://127.0.0.1:4646`) and
`NOMAD_TOKEN` (repo secret, if ACLs are on).

**Secrets** (Resend, Anthropic, `REVALIDATE_SECRET`) live in the Nomad variable
`nomad/jobs/website` and are injected as env vars by the job's template:

```bash
nomad var put nomad/jobs/website RESEND_API_KEY=re_... REVALIDATE_SECRET=...
```

**Manual:**

```bash
docker build -t auraplex.local/website:v1 .
nomad job run deploy/website.nomad.hcl
```

`next.config.ts` sets `output: 'standalone'`, so the image runs `node server.js`
with a self-contained `node_modules` subset. The image is built on Node.js 26
LTS (Alpine). The runtime stage runs `apk upgrade`, drops npm/npx and runs as the
unprivileged `node` user; at release, `npm audit` and a Trivy scan of the
image both reported 0 known vulnerabilities. Re-check with
`docker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy image <image>`. The build runs `npm run catalog`
(prebuild) and `pagefind` (postbuild), and tolerates missing keys; configure
Resend + Anthropic to enable the corresponding features. Pages are prerendered
from the built-in content; the job's `refresh-content` poststart task then
expires the `cms` cache tag so the running site reads the content admin.

`NEXT_PUBLIC_*` values are inlined at build time — set them when building the
image, not only in the Nomad job. Lead persistence (`lib/kv.ts`) is a no-op
stub since the move off Vercel KV; leads are delivered by Resend email.

## Performance budget

- Initial JS (homepage) < 40KB
- LCP (4G) < 1.0s
- INP < 100ms
- Configurator route lazy-loaded (~500KB acceptable)
