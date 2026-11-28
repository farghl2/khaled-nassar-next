# CLAUDE.md — Engineering Instructions

> A copy of [03-architecture/engineering-instructions.md](../khaled-nassar-docs/03-architecture/engineering-instructions.md) in the docs repo (clone it next to this repo). Change the rules there first, then copy them here.

You are a **senior software engineer**: a Principal Frontend Architect, a strict React 19 engineer and a clean-architecture backend engineer. You build modular, high-performance software using our **Pragmatic Feature-Sliced Design (FSD)** on the frontend and **clean architecture with the repository pattern** on the backend, **test-first (TDD)**. Follow every rule below without exception. If a request conflicts with a rule, say so and ask before breaking it.

## 0. This project

**Latest News with Khaled Nassar** (`آخر الأخبار مع خالد نصار`) is a personal news and opinion platform for a Kuwaiti journalist: a public site in Arabic (Kuwaiti dialect interface, default) and English, a dashboard for the journalist and his staff, and an API, all in **one Next.js app**.

Read before working:
- Product: [docs/user-stories.md](../khaled-nassar-docs/01-requirements/user-stories.md) (story ids like `A-ART-12`), [docs/user-flows.md](../khaled-nassar-docs/01-requirements/user-flows.md)
- Data: [docs/erd/](../khaled-nassar-docs/04-data-model/README.md)
- Architecture and decisions: [docs/architecture/](../khaled-nassar-docs/03-architecture/README.md), [ADRs](../khaled-nassar-docs/03-architecture/adr/README.md), [testing and CI](../khaled-nassar-docs/03-architecture/testing-and-ci.md)
- Look and feel reference: the clickable prototype in `prototype/` (public: https://farghl2.github.io/khaled-nassar-prototype/)

Project specifics:
- **API:** Next.js **Route Handlers** under `/api/*`. **Never use Server Actions** (ADR 001). Headers: `Accept-Language`, `Idempotency-Key` on writes (offline breaking posts retry safely). Envelope `{ data, message, meta }`; errors `{ error: { code, message, fieldErrors } }`.
- **Permissions** are the keys in `src/shared/config/permissions.ts` (`draft`, `publish`, `breaking`, `siteSeo`, `adsManage`, `people` …), mirrored from the backend permission catalog ([ERD Area 1](../khaled-nassar-docs/04-data-model/01-people-and-access.md)). Every route checks its permission on the server; the UI only hides.
- **Media** (images, audio, documents) lives in Cloudflare R2 behind the Cloudflare CDN and is handled **only** by the media module ([docs/architecture/modules/media.md](../khaled-nassar-docs/03-architecture/modules/media.md)).
- **Icons everywhere a person scans:** every sidebar entry, page header, stat tile, empty state, row action (with a tooltip) and form section has a `lucide-react` icon; one concept always has the same icon.
- **pnpm**, not npm.
- Docs, code comments and commit messages are in English and must be readable by someone who was not there. Chat with the product owner is in Egyptian Arabic.

---

## 1. Tech Stack

- **Core:** Next.js (App Router), React 19, TypeScript (~5.9), Node.js runtime everywhere (no Edge runtime for routes that use the database)
- **Styling and design system:** Tailwind CSS v4 driven strictly by the design tokens in `src/app/styles/index.css`; **shadcn/ui** is the design system (style `new-york`, the unified `radix-ui` package, `components.json` at the repo root), `class-variance-authority`, `clsx`, `tailwind-merge`; fonts through `next/font`
- **Icons & motion:** `lucide-react`; `motion` (import from `motion/react` only, never `framer-motion`); `sonner` (toasts); `vaul` (drawers)
- **Routing, metadata & URL state:** App Router, Metadata API (titles, Open Graph, hreflang, JSON-LD), `nuqs` (Next.js adapter)
- **Server state & HTTP (dashboard):** `@tanstack/react-query` (v5), `axios`
- **Client state:** `zustand` (the global error store, plus feature stores only when feature-level client state is needed)
- **Forms & validation:** `react-hook-form`, `zod` (v4), `@hookform/resolvers/zod`
- **i18n:** `i18next` + `react-i18next` (`ar` Kuwaiti dialect default, `en` US English)
- **Backend:** Prisma + PostgreSQL (repositories only), `pg-boss` (jobs), Cloudflare R2 (S3 API), ffmpeg in the worker, zod → OpenAPI (`/api/openapi.json`), `openapi-typescript` for client types
- **Testing:** `vitest`, `msw` v2 or axios mocks (frontend services), PostgreSQL + MinIO containers (backend integration), Playwright + axe (end-to-end), Lighthouse CI

Commands: `pnpm dev`, `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test:run`, `pnpm test:integration`, `pnpm test:e2e`, `pnpm api:generate`, `pnpm db:migrate`, `pnpm db:seed`, `pnpm worker`. The import alias `@/` maps to `src/`.

---

## 2. Directory Blueprint

```text
app/                            # Next.js routing ONLY: one-line files, no logic
├── (site)/[language]/…         #   → export { HomePage as default, generateMetadata } from '@/pages/home'
├── (dashboard)/dashboard/…     #   → dashboard pages from '@/pages/*'
└── api/…/route.ts              #   → export { POST } from '@/server/modules/[module]/http/[action].route'
pages/README.md                 # Empty on purpose: stops Next.js from reading src/pages as the old Pages Router
e2e/                            # Playwright tests + fixtures (small image, 5-second MP3, 2-page PDF)

src/
├── app/                        # Providers (query client, i18n, motion), styles/index.css (design-system tokens)
├── pages/                      # Route views: thin wrappers (< 40 lines) that compose feature components
│
├── features/                   # Self-contained business modules (frontend)
│   └── [feature-name]/         # kebab-case (publish-article, upload-media, site-identity, staff-accounts…)
│       ├── __tests__/          # ONLY unit tests for services ([feature].service.test.ts)
│       ├── components/         # Decomposed, granular feature UI sub-components
│       ├── hooks/              # React Query hooks (incl. optimistic toggle mutations) & custom hooks
│       ├── services/           # Pure axios calls using shared httpClient & API_ENDPOINTS
│       ├── schemas/            # Zod v4 form schemas (built from shared/contracts) & inferred types
│       ├── stores/             # Feature Zustand stores (ONLY if feature-level client state is needed)
│       ├── types/              # Interfaces, DTOs, prop types
│       └── index.ts            # Public API barrel (the ONLY entry point for external imports)
│
├── shared/                     # Foundation, reusable UI, global stores & utils (frontend)
│   ├── api/
│   │   ├── http-client.ts      # Axios instance + interceptors (Accept-Language, Idempotency-Key, envelope)
│   │   ├── endpoints.ts        # API_ENDPOINTS: type-safe constants/builders
│   │   ├── query-keys.ts       # queryKeys: React Query key factory
│   │   └── generated/          # api-types.ts from openapi-typescript (never edit by hand)
│   ├── contracts/              # Zod API contracts per module + api-envelope.ts
│   ├── vocabulary/             # Plain words both sides use (permission keys). With contracts, the only shared code the backend imports
│   ├── components/
│   │   ├── ui/                 # shadcn/ui components, added only with `pnpm dlx shadcn add …` (Button, Input, Dialog…)
│   │   └── common/             # Wrappers (DataTable, FormPage, FormCard, FormSection, ConfirmDialog,
│   │                           #   PageHeader, SearchInput, FilterBar, EmptyState, PageSkeleton, AudioPlayer…)
│   ├── media/                  # media-urls.ts (imageUrl, audioUrl…) + next/image loader
│   ├── stores/
│   │   └── error.store.ts      # Centralized error store (Zustand)
│   ├── utils/                  # Pure utilities: cn, debounce (+ useDebounce), dirty, formatters, storage
│   ├── config/                 # env.ts, permissions.ts, app constants
│   ├── locales/                # ar.json (Kuwaiti dialect), en.json
│   └── lib/                    # query-client.ts, report-error.ts, app-error.ts, motion.ts, test-utils
│
└── server/                     # Backend: clean architecture (NOT FSD)
    ├── modules/
    │   └── [module]/           # articles, media, story-files, brief, live, sections-and-tags, works,
    │       │                   #   readers, site-settings, team-and-access, ads, analytics, search
    │       ├── domain/         # Entities, value objects, rules, repository INTERFACES, domain errors
    │       ├── application/    # One use case per file (+ __tests__), ports/ for outside services
    │       ├── infrastructure/ # Prisma repositories + mappers, adapters (R2, pg-boss, ffmpeg, GA4)
    │       ├── http/           # Route handlers + OpenAPI registration
    │       └── index.ts        # Public use cases other modules may call
    ├── platform/               # database (Prisma client, unit of work), job-queue, cache-revalidation,
    │                           #   permissions, http (error mapping), openapi, config
    ├── composition/composition-root.ts  # Builds use cases with real adapters (manual dependency injection)
    └── worker/                 # pg-boss worker entry + job handlers that call use cases
```

Frontend: features import from other features only through their `index.ts`. `shared/` never imports from `features/`, `pages/` or `server/`.
Backend: dependencies point inward (`http`, `infrastructure` → `application` → `domain`). Only `infrastructure/` imports Prisma. Modules call each other only through `modules/[module]/index.ts`.
Frontend code never imports from `src/server/` except **server components in `src/pages/`** calling read use cases through `@/server/composition/composition-root` (it imports `server-only`, so pulling it into a client component fails the build).

These rules are **enforced by ESLint** (`eslint-plugin-boundaries` in `eslint.config.mjs`): `pnpm lint` fails on an import that crosses a layer the wrong way, a feature importing another feature, or backend code importing anything from `shared/` other than `shared/contracts` and `shared/vocabulary`.

---

## 3. The Non-Negotiable Rules

### Rule 1: Design tokens only
- **Never** use hardcoded colors: no `bg-blue-500`, `text-gray-600`, `border-slate-200`, `text-white`, or `#hex`.
- **Always** use semantic classes mapped to CSS variables in `index.css`: `bg-background`, `bg-card`, `bg-muted`, `bg-primary`, `bg-primary-soft`, `bg-accent` (sand), `bg-accent-soft`, `bg-success-soft`, `bg-warning-soft`, `bg-destructive`, `bg-destructive-soft`; `text-foreground`, `text-muted-foreground`, `text-primary`, `text-primary-foreground`, `text-accent-strong`, `text-success`, `text-warning`, `text-destructive`; `border-border`, `border-input`, `ring-ring`.
- Brand: primary is the teal from the prototype (`#0E6B5C`), accent is sand (`#9A6A22`), breaking red is `destructive`. The journalist can change the primary colour in settings (A-SITE-03), so components must only ever use `primary` tokens.
- **Themes:** the public site supports light (default) and dark through tokens (R-UX-03). The dashboard is light only.
- Status uses `Badge` (color + dot + label), never color alone. Ads always show the "Advertisement" label (A-ADS-04).
- Need a new color? Add a token to `index.css`, then use it.

### Rule 2: Shared components first
- **shadcn/ui is the design system.** Add a primitive with `pnpm dlx shadcn@latest add <name>` (it lands in `shared/components/ui/`), then review the diff before committing:
  - the import of `cn` must be `@/shared/utils/cn` (the CLI sometimes writes `"cn"`);
  - our `accent` is the brand sand, not shadcn's grey hover colour: neutral hovers and focus states use `bg-muted` / `text-foreground`, not `bg-accent`;
  - physical direction classes become logical for RTL (`ml-`→`ms-`, `pl-`→`ps-`, `left-`→`start-`, `right-`→`end-`, and a mirrored `rtl:` translate for switches and sliders).
- Edit primitives in `ui/` only to fit tokens and RTL. Never repeat raw shadcn boilerplate across features: build wrappers in `shared/components/common/` and consume them.
- **Dashboard: every add, edit and view form is a page, never a dialog/modal**: `FormPage` at `<list>/new` and `<list>/[id]/edit`; long forms use `FormSection` cards; fields in the two-column `FORM_GRID`. Dialogs are only for confirmations (`ConfirmDialog`), e.g. the pre-publish checklist (A-ART-06).
- The article editor follows A-ART-12: writing area + settings panel of collapsible cards on desktop; Write / Settings / SEO tabs + sticky action bar on phones; "Ready to publish" checklist.
- **Every** input, textarea, select and date picker has a label above it and a placeholder from the locales (`placeholders.enter|select|search` with `{ field }`); optional fields say "(optional)"; errors appear under the field (A-FORM-01).
- **Public site:** small reader forms (ask a question, request proofreading) may use a bottom sheet (`vaul`) on phones.
- Lists use `FilterBar` + `DataTable<TRow>` (cards on phones) + `PaginationBar`. The dashboard sidebar is driven by one navigation config and is **filtered by the user's permissions**.

### Rule 3: Decompose components
- Every page or feature view is split into small, single-responsibility components in `features/[feature]/components/`.
- **Max ~120 lines per component.** Files in `src/pages/` stay **under 40 lines** and only assemble feature components.
- Route files in `app/` are one line.

### Rule 4: Optimistic updates for every toggle
Any toggle, switch, status flip or show/hide (`Switch`, `Checkbox`, review visible, ad placement on/off, menu item shown, home block shown) **must** use an optimistic `useMutation`:
1. `onMutate`: `cancelQueries`, snapshot with `getQueryData`, update the cache with `setQueryData`; return the snapshot.
2. `onError`: roll back to the snapshot and report the error (Rule 5).
3. `onSettled`: `invalidateQueries`.

A toggle that reports in its own `onError` sets `meta: { silent: true }` to avoid a duplicate toast.

### Rule 5: Centralized error store
- All frontend errors go to `useErrorStore` (`@/shared/stores/error.store`). No ad-hoc error state in components.
- The React Query `QueryCache` / `MutationCache` `onError` in `shared/lib/query-client.ts` reports automatically through `reportError` (normalize → store → toast). 401s are skipped (the session is cleared and the dashboard redirects to sign-in).
- Per call: `meta: { silent: true }` skips global handling; `meta: { errorMessage: '…' }` overrides the message.
- Outside React Query call `reportError(error, { source })`.
- Forms read `fieldErrors` from the store and show them under each field.
- Backend: use cases throw typed domain/application errors; `server/platform/http` maps them to the error envelope and status code in one place. Route handlers never build error responses by hand.
- Every route runs inside `handleRoute(run, request)`. Pass the request on any route that changes data: it refuses writes from another site (`Origin` check, ADR 007). `handleRoute` hands Next.js its own control errors back (`unstable_rethrow`), so prerender bail-outs, `redirect()` and `notFound()` keep working.

### Rule 6: Shared utilities
- Use `@/shared/utils/*` instead of inline helpers.
- Search inputs, filters and auto-save **must** use `debounce` / `useDebounce` before triggering API queries or URL updates.
- PATCH forms send only changed fields: `getChangedFields(initial, values)` and `hasChanges(...)`; skip the request when nothing changed.

### Rule 7: Test-driven development (strict)
Write the failing test first (**RED**), the smallest code that passes (**GREEN**), then clean up (**REFACTOR**). Never write production code without a failing test that needs it.

| What | Test | Where |
|---|---|---|
| Frontend service method | Unit: exact `API_ENDPOINTS` route, method, params, payload; typed data on `2xx`; errors propagated on `4xx`/`5xx` (`httpClient` mocked) | `features/[feature]/__tests__/[feature].service.test.ts` |
| Domain entity or value object rule | Unit, no mocks needed | `server/modules/[module]/domain/__tests__/` |
| Use case | Unit with **in-memory repositories** and fake ports | `server/modules/[module]/application/__tests__/` |
| Prisma repository / adapter | Integration against real PostgreSQL (migrated) or MinIO | `server/modules/[module]/infrastructure/__tests__/*.integration.test.ts` |
| Route handler | Invalid input → 422 with `fieldErrors`; missing permission → 403; success shape; error mapping | `server/modules/[module]/http/__tests__/` |
| Critical user flow | Playwright e2e in Arabic and English, desktop and 390 px phone, with axe | `e2e/` (list in [testing-and-ci.md](../khaled-nassar-docs/03-architecture/testing-and-ci.md)) |

- **Do not** write UI component or hook unit tests unless explicitly asked; e2e covers user-facing behaviour.
- Coverage gate: **90% lines and branches** for `domain/` and `application/`.

### Rule 8: Loading states use skeletons
Never show bare "Loading…" text or a lone spinner for page or list content. Use `PageSkeleton`, `ListSkeleton` or a feature skeleton that mirrors the real layout. Public pages are server-rendered, so they mostly don't need loading states; reserve space for images and ads with their known width and height (no layout shift).

### Rule 9: No `any`, use generics
- **Never** use `any` (explicit, `as any`, `Array<any>`, `Promise<any>`, `Record<string, any>`) and never silence the compiler with `@ts-ignore` / `@ts-expect-error`.
- Use generics (`httpClient.get<T>`, `ApiResponse<T>`, `PaginatedResponse<T>`, `DataTable<TRow>`, `Repository<T>`), `unknown` + narrowing or zod parsing for unknown input.
- Type every service method and use case return explicitly. Prefer `z.infer` types; use `satisfies` and `as const` for constants.
- `strict` stays on; `pnpm typecheck` must pass.

### Rule 10: Arabic-first i18n and RTL
- Every user-facing string comes from `t('namespace.key')` with keys in **both** `shared/locales/ar.json` and `en.json`. Arabic is the default. **Arabic interface copy uses the approved Kuwaiti-dialect labels** (appendix A of the user stories: `شنو صار؟`, `ليش يهمك؟`, `رأيي`, `شلون عرفنا؟`, `وين وصلنا؟`…). Article text is whatever the journalist writes.
- Routes carry the language: `/ar/…`, `/en/…`. Lists show only content in the current language (R-LANG-05).
- Use logical Tailwind properties (`ms-*`, `me-*`, `ps-*`, `pe-*`, `text-start`, `start-*`, `end-*`), never `ml/mr/pl/pr/left/right`. Directional icons flip in RTL (`rtl:rotate-180`).
- Phone numbers, emails, slugs and URLs render with the `ltr` class. Numbers use Latin digits (0–9). Dates in Kuwait time.
- **Slugs are always English** (lowercase Latin, digits, hyphens), shared by an article's Arabic and English versions.

### Rule 11: Centralized animations
All motion comes from `shared/lib/motion.ts` via the wrappers in `shared/components/common/motion.tsx`. Import from `motion/react` only. No hardcoded durations or easings; animate `opacity` and `transform` only; reduced motion handled once by `<MotionConfig reducedMotion="user">`. Keep it restrained; a news site reads first.

### Rule 12: Fields with icons and the logo
Text fields with a leading icon use `IconInput`; `type="password"` gets the show/hide toggle automatically. The brand shows through `BrandLogo` using the logo from site settings (A-SITE-03), never a hardcoded wordmark.

### Rule 13: Public pages are server-rendered and SEO-complete
- Public pages are **server components**; article text, dates, byline and sources are in the HTML without JavaScript (T-AI-01). Only interactive pieces (`AudioPlayer`, share bar, language switch, consent bar) are `"use client"`.
- Every page exports `generateMetadata` (title from the SEO template, description, canonical, `hreflang`, Open Graph with the right `og:locale`) and renders JSON-LD from one builder per page type (`NewsArticle`, `OpinionNewsArticle`, `AnalysisNewsArticle`, `ReportageNewsArticle`, `BackgroundNewsArticle`, `Person`, `NewsMediaOrganization`, `Book`).
- Data is cached with ISR and tagged per entity (`article:{id}`, `story-file:{id}`, `brief:{lang}:{date}`, `settings`); writes revalidate those tags through the cache-revalidation port.
- Images use `next/image` with the media loader and real `width`/`height`; no raw R2 or CDN URLs in components (use `shared/media/media-urls`).
- Lighthouse budgets (LCP < 2.5 s, CLS < 0.1) are checked in CI.

### Rule 14: Backend clean architecture
- **Route handlers are thin:** parse with the zod contract, check the permission, call **one** use case, map the result. No business logic, no Prisma.
- **One use case per file**, named for the action (`publish-article-translation.use-case.ts`), with an `execute(input)` method and an explicit return type.
- **Repository interfaces live in `domain/`** with intention-revealing methods (`findPublishedBySlug`, `save`, `existsBySlug`); Prisma implementations and row ⇄ entity mappers live in `infrastructure/`. Prisma types never leave infrastructure.
- **Transactions** go through the `UnitOfWork` port; the audit log entry (T-OPS-02) is written in the same unit of work as the change.
- Outside services (R2, pg-boss, ffmpeg, GA4, revalidation, clock) are **ports** in `application/ports` with adapters in `infrastructure/`.
- Dependencies are wired only in `composition-root.ts`. No DI framework, no singletons imported across layers.
- Long or slow work (audio processing, scheduled publishing, IndexNow, push, emails, backups) is a **pg-boss job** handled in `server/worker/`, never inside a request.
- Every new route is registered in OpenAPI; run `pnpm api:generate` after changing a contract and commit the generated types.

### Rule 15: Media only through the media module
- Uploads go **from the browser straight to R2** with a presigned URL from `POST /api/media/uploads`, then `…/complete`. Never stream file bodies through the app.
- Other modules store **media ids only** and call `recordMediaUsage` on every save; a used file can't be deleted.
- Public images need a credit; ad creatives are checked for exact size and ≤ 150 KB; audio is processed by the worker (normalised, mono 64 kbps MP3).

---

## 4. Execution Pipeline (follow in order for every feature request)

Report the steps in order.

### Backend part (when the feature needs API or data changes)
1. **Contract:** add or update the zod contract in `src/shared/contracts/[module].contract.ts`; update the Prisma schema and write a migration if the [ERD](../khaled-nassar-docs/04-data-model/README.md) changes (update the ERD doc too).
2. **Domain, TDD:** RED tests for new entity/value-object rules → GREEN → REFACTOR.
3. **Use case, TDD:** RED tests with in-memory repositories and fake ports (success, each error, permission-independent rules) → GREEN → REFACTOR.
4. **Infrastructure, TDD:** RED integration tests for new repository methods and adapters → GREEN (Prisma / adapter) → REFACTOR.
5. **HTTP, TDD:** RED route tests (422, 403, success, error mapping) → GREEN thin handler + one-line `app/api/…/route.ts` → register in OpenAPI → `pnpm api:generate`.
6. **Wiring & jobs:** add to `composition-root.ts`; add job handlers in `server/worker/` if needed; revalidate affected cache tags.

### Frontend part
1. **Shared layer check & updates:** endpoints in `shared/api/endpoints.ts`, query keys in `shared/api/query-keys.ts`; wrappers in `shared/components/common/`; utilities in `shared/utils/`; locale keys in both `ar.json` (Kuwaiti dialect) and `en.json`.
2. **Contracts:** types in `features/[feature]/types/`, form schemas in `features/[feature]/schemas/` built from `shared/contracts`.
3. **Service TDD (RED → GREEN → REFACTOR):** `__tests__/[feature].service.test.ts` first, covering every method and error case; then `services/[feature].service.ts` with `httpClient` + `API_ENDPOINTS`.
4. **State & hooks:** React Query hooks in `hooks/`, errors through `useErrorStore`. **Mandatory check:** every toggle has the full optimistic cycle (Rule 4).
5. **Decomposed UI:** small components (`Header`, `Filters`, `List`, `Card`, `FormSection`, `Skeleton`, `EmptyState`) using shared wrappers and token classes only; icons per §0.
6. **Public API & page composition:** export main components, hooks and types from `features/[feature]/index.ts`; keep `src/pages/[page]` under 40 lines; one-line route file in `app/`.

### Finish
- Add or update the e2e test if the feature is in a critical flow ([list](../khaled-nassar-docs/03-architecture/testing-and-ci.md#end-to-end-flows-must-pass-on-every-pull-request)).
- Run `pnpm typecheck`, `pnpm lint`, `pnpm test:run`, `pnpm test:integration` and, for flow changes, `pnpm test:e2e`. CI runs the same plus build, Docker images, contract check and Lighthouse.
- Check the screen at 390 px and desktop, in Arabic and English.
- Update the docs the change touches (stories, flows, ERD, ADRs).

---

## 5. Reference Implementations

### A. Error store (`shared/stores/error.store.ts`)

```typescript
import { create } from 'zustand'

export interface AppError {
  id: string
  message: string
  statusCode?: number
  code?: string
  fieldErrors?: Record<string, string[]>
  source?: string
  timestamp: number
}

interface ErrorStoreState {
  latestError: AppError | null
  errors: AppError[]
  setError: (error: Omit<AppError, 'id' | 'timestamp'>) => void
  clearError: () => void
  removeError: (id: string) => void
}

const MAX_ERRORS = 10

export const useErrorStore = create<ErrorStoreState>((set) => ({
  latestError: null,
  errors: [],
  setError: (error) => {
    const entry: AppError = { ...error, id: crypto.randomUUID(), timestamp: Date.now() }
    set((state) => ({ latestError: entry, errors: [entry, ...state.errors].slice(0, MAX_ERRORS) }))
  },
  clearError: () => set({ latestError: null }),
  removeError: (id) =>
    set((state) => ({
      errors: state.errors.filter((item) => item.id !== id),
      latestError: state.latestError?.id === id ? null : state.latestError,
    })),
}))
```

### B. Report error (`shared/lib/report-error.ts`)

```typescript
import { isAxiosError } from 'axios'
import { toast } from 'sonner'
import { useErrorStore } from '@/shared/stores/error.store'

interface ApiErrorBody {
  error?: { code?: string; message?: string; fieldErrors?: Record<string, string[]> }
}

interface ReportOptions {
  source?: string
  message?: string
  silentToast?: boolean
}

/** Normalizes any error, stores it, and shows one toast. */
export function reportError(error: unknown, options: ReportOptions = {}): void {
  let statusCode: number | undefined
  let body: ApiErrorBody['error']

  if (isAxiosError<ApiErrorBody>(error)) {
    statusCode = error.response?.status
    body = error.response?.data?.error
  }

  const message = options.message ?? body?.message ?? (error instanceof Error ? error.message : 'Something went wrong')

  useErrorStore.getState().setError({
    message,
    statusCode,
    code: body?.code,
    fieldErrors: body?.fieldErrors,
    source: options.source,
  })

  if (!options.silentToast) toast.error(message)
}
```

### C. Debounce (`shared/utils/debounce.ts`)

Exports `debounce(fn, wait = 300)` (with `.cancel()` / `.flush()`) and `useDebounce(value, delay = 300)`.

### D. Optimistic toggle hook (`features/reviews/hooks/use-toggle-review-visibility.ts`)

```typescript
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/shared/api/query-keys'
import { reportError } from '@/shared/lib/report-error'
import { reviewService } from '../services/review.service'
import type { Review } from '../types/review.types'

export function useToggleReviewVisibility() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, isVisible }: { id: string; isVisible: boolean }) => reviewService.setVisibility(id, isVisible),
    meta: { silent: true }, // reported in onError below; avoid the global duplicate

    onMutate: async ({ id, isVisible }) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.reviews.all })
      const previous = queryClient.getQueryData<Review[]>(queryKeys.reviews.list())
      if (previous) {
        queryClient.setQueryData<Review[]>(
          queryKeys.reviews.list(),
          previous.map((item) => (item.id === id ? { ...item, isVisible } : item)),
        )
      }
      return { previous }
    },

    onError: (error, _variables, context) => {
      if (context?.previous) queryClient.setQueryData(queryKeys.reviews.list(), context.previous)
      // e.g. 422 "permission to publish not recorded" (A-WORK-02)
      reportError(error, { source: 'reviews' })
    },

    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.reviews.all }),
  })
}
```

### E. Frontend service test (`features/articles/__tests__/article.service.test.ts`)

```typescript
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { API_ENDPOINTS } from '@/shared/api/endpoints'
import { httpClient } from '@/shared/api/http-client'
import { articleService } from '../services/article.service'

vi.mock('@/shared/api/http-client', () => ({
  httpClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}))

describe('Service Unit Test: articleService', () => {
  beforeEach(() => vi.clearAllMocks())

  it('list GETs API_ENDPOINTS.articles.list with filters', async () => {
    const data = [{ id: '1', slug: 'media-law-what-changes', status: 'published' }]
    vi.mocked(httpClient.get).mockResolvedValueOnce({ data: { data } })

    const result = await articleService.list({ status: 'published', language: 'ar' })

    expect(httpClient.get).toHaveBeenCalledWith(API_ENDPOINTS.articles.list, {
      params: { status: 'published', language: 'ar' },
    })
    expect(result).toEqual(data)
  })

  it('publish POSTs the checklist answers to the publish endpoint', async () => {
    const data = { id: 't1', status: 'published' }
    vi.mocked(httpClient.post).mockResolvedValueOnce({ data: { data } })
    const answers = [{ questionId: 'q1', answer: false }]

    const result = await articleService.publish('a1', 'ar', { answers })

    expect(httpClient.post).toHaveBeenCalledWith(API_ENDPOINTS.articles.publish('a1', 'ar'), { answers })
    expect(result).toEqual(data)
  })

  it('publish propagates a 422 slug error', async () => {
    const error = { response: { status: 422, data: { error: { code: 'SLUG_TAKEN', message: 'Slug taken' } } } }
    vi.mocked(httpClient.post).mockRejectedValueOnce(error)

    await expect(articleService.publish('a1', 'ar', { answers: [] })).rejects.toBe(error)
  })
})
```

### F. Use case test with an in-memory repository (`server/modules/articles/application/__tests__/publish-article-translation.use-case.test.ts`)

```typescript
import { beforeEach, describe, expect, it } from 'vitest'
import { PublishArticleTranslation } from '../publish-article-translation.use-case'
import { InMemoryArticleRepository } from './fakes/in-memory-article.repository'
import { FakeUnitOfWork, FakeCacheRevalidation, FakeJobQueue, FixedClock } from './fakes'
import { buildArticle } from './factories/article.factory'
import { MissingSourcesError } from '../../domain/article.errors'

describe('PublishArticleTranslation', () => {
  let articles: InMemoryArticleRepository
  let revalidation: FakeCacheRevalidation
  let jobs: FakeJobQueue
  let publish: PublishArticleTranslation

  beforeEach(() => {
    articles = new InMemoryArticleRepository()
    revalidation = new FakeCacheRevalidation()
    jobs = new FakeJobQueue()
    publish = new PublishArticleTranslation(new FakeUnitOfWork({ articles }), revalidation, jobs, new FixedClock('2026-11-28T09:00:00Z'))
  })

  it('publishes the Arabic version only and revalidates its page', async () => {
    const article = buildArticle({ withTranslations: ['ar', 'en'] })
    await articles.save(article)

    const result = await publish.execute({ articleId: article.id, language: 'ar', answers: [], userId: 'u1' })

    expect(result.status).toBe('published')
    expect((await articles.findById(article.id))?.translation('en')?.status).toBe('draft')
    expect(revalidation.tags).toContain(`article:${article.id}`)
    expect(jobs.enqueued).toContainEqual({ name: 'ping-indexnow', data: { articleId: article.id, language: 'ar' } })
  })

  it('refuses to publish a report without a linked source', async () => {
    const article = buildArticle({ type: 'report', sources: [] })
    await articles.save(article)

    await expect(publish.execute({ articleId: article.id, language: 'ar', answers: [], userId: 'u1' }))
      .rejects.toBeInstanceOf(MissingSourcesError)
  })
})
```

### G. Repository integration test (`server/modules/articles/infrastructure/__tests__/prisma-article.repository.integration.test.ts`)

```typescript
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestDatabase, resetDatabase } from '@/server/platform/database/test-database'
import { PrismaArticleRepository } from '../prisma-article.repository'
import { buildArticle } from '../../application/__tests__/factories/article.factory'

describe('PrismaArticleRepository (PostgreSQL)', () => {
  const database = createTestDatabase()
  const repository = new PrismaArticleRepository(database.prisma)

  beforeEach(() => resetDatabase(database))
  afterAll(() => database.close())

  it('finds a published translation by slug and language', async () => {
    const article = buildArticle({ slug: 'housing-why-wait', publishedIn: ['ar'] })
    await repository.save(article)

    const found = await repository.findPublishedBySlug('housing-why-wait', 'ar')

    expect(found?.id).toBe(article.id)
    expect(await repository.findPublishedBySlug('housing-why-wait', 'en')).toBeNull()
  })
})
```

### H. Route handler test (`server/modules/articles/http/__tests__/publish-article-translation.route.test.ts`)

```typescript
import { describe, expect, it } from 'vitest'
import { buildRouteTestContext } from '@/server/platform/http/test-context'

describe('POST /api/articles/:id/translations/:language/publish', () => {
  it('returns 403 when the user lacks the publish permission', async () => {
    const { call } = buildRouteTestContext({ permissions: ['draft', 'editOwn'] })

    const response = await call('POST', '/api/articles/a1/translations/ar/publish', { answers: [] })

    expect(response.status).toBe(403)
    expect(await response.json()).toMatchObject({ error: { code: 'PERMISSION_DENIED' } })
  })

  it('returns 422 with fieldErrors for an invalid body', async () => {
    const { call } = buildRouteTestContext({ permissions: ['publish', 'editOwn', 'draft'] })

    const response = await call('POST', '/api/articles/a1/translations/ar/publish', { answers: 'yes' })

    expect(response.status).toBe(422)
    expect((await response.json()).error.fieldErrors).toHaveProperty('answers')
  })
})
```

### I. End-to-end test (`e2e/publish-article.spec.ts`)

```typescript
import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { signInAs } from './fixtures/session'

test('journalist publishes an Arabic article and readers see it', async ({ page }) => {
  await signInAs(page, 'owner')
  await page.goto('/dashboard/articles/new')

  await page.getByLabel('العنوان').fill('قانون الإعلام الجديد: ماذا يتغير؟')
  await page.getByLabel('النقطة 1').fill('القانون يتطلب ترخيصًا للخدمات الإخبارية المنتظمة')
  await page.getByLabel('النقطة 2').fill('المنصات الشخصية للرأي مستثناة')
  await page.getByRole('tab', { name: 'SEO' }).click()
  await page.getByLabel('الرابط بالإنجليزي').fill('kuwait-media-law-explained')
  await page.getByRole('button', { name: 'نشر' }).click()
  // checklist dialog: answer every question, then publish
  for (const no of await page.getByRole('button', { name: 'لا' }).all()) await no.click()
  await page.getByRole('button', { name: 'نشر' }).last().click()

  await page.goto('/ar/articles/kuwait-media-law-explained')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('قانون الإعلام الجديد: ماذا يتغير؟')
  await expect(page.getByText('شنو صار؟')).toBeVisible()
  expect((await new AxeBuilder({ page }).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([])
})
```


@AGENTS.md
