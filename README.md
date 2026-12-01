# Latest News with Khaled Nassar · App

> **آخر الأخبار مع خالد نصار** — the public site, the dashboard and the API, in one Next.js app.

Product, architecture and data model live in the docs repo **khaled-nassar-docs**. Clone it next to this one (`../khaled-nassar-docs`); links in [CLAUDE.md](CLAUDE.md) expect it there. Engineering rules: [CLAUDE.md](CLAUDE.md).

## Stack

| Part | Choice |
|---|---|
| App | Next.js 16 (App Router, Cache Components), React 19, TypeScript |
| API | Route Handlers under `/api/*` (no Server Actions), zod contracts → OpenAPI at `/api/openapi.json` |
| Design system | shadcn/ui on our tokens (`components.json`, `src/shared/components/ui`), Tailwind CSS 4, lucide |
| Frontend | Feature-Sliced Design: `app`, `pages`, `features`, `shared`; TanStack Query, axios, react-hook-form, i18next, nuqs, zustand |
| Backend | Clean architecture in `src/server/modules/*` (domain, application, infrastructure, http); Prisma 7 + PostgreSQL in repositories only |
| Jobs | pg-boss worker (`pnpm worker`) with ffmpeg |
| Media | Cloudflare R2 (MinIO locally) |
| Tests | Vitest (unit + integration on real PostgreSQL), Playwright + axe (desktop and 390px phone) |

## Run it locally

Needs Node 22, pnpm 10 and Docker.

```bash
pnpm install
```

```bash
cp .env.example .env
```

```bash
docker compose up -d
```

```bash
pnpm db:deploy
```

```bash
pnpm owner:create
```

```bash
pnpm dev
```

`db:deploy` applies migrations and syncs the permission catalog. `owner:create` makes the one owner account (there is no public sign-up); 2FA is set up at the first sign-in.

Open http://localhost:3000 (redirects to `/ar`), http://localhost:3000/en, http://localhost:3000/dashboard and http://localhost:3000/api/health.

Local services: PostgreSQL on port **5442**, MinIO on **9100** (console on 9101).

## Commands

| Command | Does |
|---|---|
| `pnpm dev` | Development server |
| `pnpm lint` | ESLint, including the architecture rules (layer and dependency direction) |
| `pnpm typecheck` | Route types + TypeScript |
| `pnpm test` / `pnpm test:run` | Unit tests (watch / once) |
| `pnpm test:coverage` | Unit tests with coverage (90% on domain and application) |
| `pnpm test:integration` | Integration tests against the Docker PostgreSQL. They refuse to run against any non-local database, because they write test data; if `.env` points at Neon, run `DATABASE_URL=postgresql://postgres:postgres@localhost:5442/khaled_nassar pnpm test:integration` |
| `pnpm test:e2e` | Builds, starts and runs Playwright (first run: `pnpm exec playwright install chromium webkit`) |
| `pnpm test:perf` | Lighthouse web vitals budgets on the production build (run `pnpm build` first; locally set `CHROME_PATH`) |
| `pnpm api:generate` | Regenerates client types from `/api/openapi.json` (server must be running) |
| `pnpm db:migrate` | Creates and applies a migration in development (then run `pnpm db:generate`) |
| `pnpm db:deploy` | Applies migrations and syncs the permission catalog (every deploy) |
| `pnpm owner:create` | Creates the first owner account from the terminal |
| `pnpm worker` | Starts the background worker |

## Where things go

```text
app/                 routes only: one-line files that re-export from src/pages or src/server
src/app/             providers, global styles and design tokens
src/pages/           one slice per screen
src/features/        one slice per user action
src/shared/          ui (shadcn), api client, contracts, config, i18n, utils
src/server/          modules (clean architecture), platform, composition root, worker
e2e/                 Playwright tests
```

The first slice, **system health**, runs through every layer and is the example to copy: contract → domain → use case → Prisma adapter → route → OpenAPI → service → hook → card.

## Deploy

- **Now:** Vercel Hobby, without a worker (ADR 008, amendment 1). Background jobs run right after the response (`JOB_RUNNER=after-response`, the default), and the nightly jobs run from Vercel Cron (`vercel.json` → `GET /api/cron/nightly`). Set these in Vercel:
  - `DATABASE_URL`, `AUTH_ENCRYPTION_KEY`, the `R2_*` settings and `NEXT_PUBLIC_*`;
  - `CRON_SECRET`: a long random string. Vercel sends it to the Cron route automatically.

  Until the worker runs, audio is kept as uploaded (no loudness normalisation or waveform) and PDFs have no first-page preview.
- **Later:** a VPS with Docker: `Dockerfile` (web, standalone build) and `Dockerfile.worker` (worker with ffmpeg and poppler). Set `JOB_RUNNER=pg-boss` so uploads are queued for the worker.

CI (`.github/workflows/ci.yml`) runs lint, types, unit tests with coverage, integration tests, the API contract check, end-to-end tests, web vitals budgets and both Docker builds on every pull request.
