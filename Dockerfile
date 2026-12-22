# syntax=docker/dockerfile:1
# Dockerfile for the Auraplex Next.js website. Place at repo root.
#
# ADAPTED FROM THE SUPPLIED pnpm VERSION TO npm. This repo's lockfile is
# package-lock.json and there is no pnpm-lock.yaml, so `pnpm install
# --frozen-lockfile` fails at the deps stage ("headless installation requires a
# pnpm-lock.yaml"). Only the two package-manager lines differ; the three-stage
# layout, the base image and the runner contract are unchanged.
#
# NOTE FOR OPS: NEXT_PUBLIC_* values are inlined by Next at BUILD time, so
# setting them in the Nomad env{} block CANNOT change an already-built image.
# They are therefore build args here, defaulted to the production values — see
# the builder stage below.
#
# Security: every stage uses the current Node.js LTS on Alpine (far fewer OS
# packages, and so far fewer CVEs, than Debian), and the runtime image drops
# npm/npx — the site runs as `node server.js`, and npm's bundled
# dependencies were the bulk of scanner findings. Scan with:
#   docker run --rm -v /var/run/docker.sock:/var/run/docker.sock \
#     aquasec/trivy image --severity HIGH,CRITICAL <image>
ARG NODE_IMAGE=node:26-alpine

FROM ${NODE_IMAGE} AS deps
WORKDIR /app
COPY package.json package-lock.json* .npmrc* ./
# Harden npm install against transient DNS / timeout blips on the runner:
# five retries with an exponential backoff up to two minutes per request,
# and skip audit/fund metadata calls that aren't needed for a build.
RUN npm config set fetch-retries 5 \
 && npm config set fetch-retry-mintimeout 20000 \
 && npm config set fetch-retry-maxtimeout 120000 \
 && npm config set fetch-timeout 600000 \
 && npm ci --no-audit --no-fund

FROM ${NODE_IMAGE} AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Build-time public config. These are baked into the client bundle AND into
# server-rendered metadata (canonical, hreflang, og:url), so they must be
# correct HERE — a Nomad env{} entry set at runtime arrives far too late.
# Defaults are production; override per environment, e.g.
#   docker build --build-arg NEXT_PUBLIC_SITE_URL=https://staging.auraplex.info .
ARG NEXT_PUBLIC_SITE_URL=https://www.auraplex.info
ARG NEXT_PUBLIC_CHAT_API_URL=https://chat-api.auraplex.info
ARG NEXT_PUBLIC_PLAUSIBLE_DOMAIN=auraplex.info
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL
ENV NEXT_PUBLIC_CHAT_API_URL=$NEXT_PUBLIC_CHAT_API_URL
ENV NEXT_PUBLIC_PLAUSIBLE_DOMAIN=$NEXT_PUBLIC_PLAUSIBLE_DOMAIN

# `npm run build` also runs prebuild (tsx scripts/build-catalog.ts) and
# postbuild (pagefind), exactly as it does locally.
RUN npm run build

FROM ${NODE_IMAGE} AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# Latest Alpine security fixes; remove the package managers the site never uses.
RUN apk upgrade --no-cache \
 && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
           /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
           /opt/yarn-* /usr/local/bin/yarn /usr/local/bin/yarnpkg

# The standalone build brings its own node_modules subset. Owned by the
# unprivileged `node` user, which needs write access to .next/ for the page
# and image caches.
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public

# Ship the Nomad job spec INSIDE the image so the deploy runner never has to
# fetch anything from GitHub — codeload.github.com has intermittently returned
# HTTP 400 for actions/checkout on the self-hosted runner, blocking every
# rollout. The deploy job extracts this file with `docker cp` after pulling
# the image; see .github/workflows/deploy.yml.
COPY --from=builder /app/deploy/website.nomad.hcl /opt/nomad/website.nomad.hcl

USER node
EXPOSE 3000
CMD ["node", "server.js"]
