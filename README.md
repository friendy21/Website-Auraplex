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

Two AI features can use the self-hosted AI service (`chat-api`, not in this repo):
the floating **AI assistant** (`components/forms/auraplex-faq-chat.tsx`) and the
**Machine Finder** (`actions/machine-finder.ts`). Both work without it: the website
answers from its own text, and a model reply is shown only when it passes every
check. If `chat-api` is down, slow, answers in the wrong language or invents a
figure, the visitor still gets a same-language answer from the site or a hand-off
to the team. `AI_USE_MODEL=0` switches the model off. Not done yet: a hosted model
(waits for a decision on cost and privacy), the `chat-api` change that makes it read
the passages the website sends (`context`), and storing AI leads. On the website side:

- **Strict guardrails, enforced here in code** (`lib/ai-guardrails.ts`), not left to the
  AI's instructions: questions that try to override the rules or are unrelated to
  Auraplex never reach the model; any speed, price, delivery time, warranty or
  certification in an answer that the website does not itself state is removed; the
  chat widget goes through `/api/ai/chat` so this applies to it too (the AI service
  address is the server setting `CHAT_API_URL`); both features are rate-limited.
  `npm run check:ai` runs the guardrail, search, answer-engine and Machine Finder
  checks (`check:ai:guard`, `check:ai:search`, `check:ai:answer`, `check:finder`), all
  plain TypeScript with no Next runtime; `npm run eval:ai -- --fixture` (or a site URL)
  scores how well the right passage is found in all three languages. The instructions to give the AI service, and an
  acceptance test, are in [docs/ai-assistant-guidelines.md](docs/ai-assistant-guidelines.md).
  The plan for making the AI better (finding the right passages, choosing the model,
  leads, measuring) is in [docs/ai-master-plan.md](docs/ai-master-plan.md).
- **Rate limits and request size** (`lib/rate-limit.ts`, `lib/read-body.ts`): a visitor
  gets 12 questions a minute and 90 an hour per endpoint, and the request body is
  read with a hard cap of 8 KB (`413` beyond it). Who a visitor is comes from the
  proxy headers, and every header a browser can send a script can forge, so:
  `CF-Connecting-IP` is believed only while `AI_TRUST_CF_CONNECTING_IP` is not `0`
  and `X-Forwarded-For` is read from the right, `AI_TRUSTED_PROXY_HOPS` entries in
  (default `1`). **Lock the origin to Cloudflare** (firewall to Cloudflare's published
  address ranges, a Cloudflare Tunnel, or Authenticated Origin Pulls); if the origin
  can be reached directly, set `AI_TRUST_CF_CONNECTING_IP=0`. Whatever the headers
  say, the table of visitors is bounded (20 000 entries) and never-seen-before
  addresses are admitted at 600 a minute in total, so forged addresses do not buy a
  fresh allowance each. The model's reply waits at most 12 seconds (the widget gives
  up at 32 seconds); after that the website's own answer is shown.
- **What the website answers by itself** (`lib/ai-answer.ts`; the model only rephrases a
  "closest thing" answer and is never the source of a fact). Where the site has no
  figure it hands off to the team instead of guessing: price, speed, capacity,
  accuracy, power, payment, discounts, manuals and videos, customer lists,
  comparisons with other makers, and certificates it does not name. Where it does
  state something it keeps its limits: the export answer covers ASEAN, so a question
  about the US, Europe or "overseas", or about installation, warranty or repair
  abroad, gets a hand-off that quotes what the site says (never a bare "Yes, we ship
  across ASEAN"); CE and SIRIM are answered as documents we ship with, not as a
  certificate of one machine. A follow-up ("and for boxes?", "berapa harganya?") is
  read with the visitor's previous question, which the widget sends as
  `previous_question`. `npm run check:ai` covers all of it in English, Malay and Chinese.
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
- The Machine Finder has its own rules recommender over the catalogue
  (`lib/machine-recommend.ts`): it asks one question at a time or recommends a real
  machine, in English, Malay and Chinese, with no model. `/recommend` is asked only
  when the rules are not confident, gets 25 seconds, and its reply is kept only if it
  names a machine in the catalogue, is in the visitor's language and has no invented
  figure. If the request itself fails, the visitor gets Retry and WhatsApp (a rate
  limit gets its own message); the server log has codes only
  (`[machine-finder] source=… model=…`). Failure notices are never sent back to the
  AI as if it had said them.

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
- **AI** — the self-hosted `chat-api` (Qwen3, outside this repo) behind `lib/model-call.ts`; the website answers by itself when it is unavailable. No hosted model is used today (see `docs/ai-master-plan.md`, Phase 2).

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
