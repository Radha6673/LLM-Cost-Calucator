# Build Log

Chronological record of how TokenTrim was built, key technical decisions, issues hit during setup, and verification milestones.

---

## 2026-12-17 — Phase 1: Project Scaffold & Supabase Schema

- **What was built:**
  - Initialized Next.js 15 App Router + TypeScript + Tailwind CSS v4 + ESLint + Vitest in [`package.json`](package.json), [`tsconfig.json`](tsconfig.json), [`next.config.ts`](next.config.ts), and [`vitest.config.ts`](vitest.config.ts).
  - Created [`.env.example`](.env.example), Zod env validation in [`src/lib/env.ts`](src/lib/env.ts) (enforcing `LLM_DAILY_CAP_USD <= 5`), and server-only Supabase admin client [`src/lib/supabase/server.ts`](src/lib/supabase/server.ts).
  - Added [`supabase/config.toml`](supabase/config.toml) and initial migration [`supabase/migrations/20261217000000_init_tokentrim.sql`](supabase/migrations/20261217000000_init_tokentrim.sql) defining `reports`, `llm_intake_usage`, `get_daily_llm_spend_usd()`, and strict RLS.
- **Verification:** `npm run lint`, `npm run typecheck`, and `npm test` (1 file, 4 tests) passed.

---

## 2026-12-17 — Phase 2: Hand-Maintained Price Table & Deterministic Cost Engine

- **What was built:**
  - Added 10 verified Anthropic, OpenAI, and Google Gemini models with official pricing URLs and check date (`2026-12-17`) in [`src/lib/pricing/models.ts`](src/lib/pricing/models.ts), plus tier definitions and Meterline commitment plans in [`src/lib/pricing/tiers.ts`](src/lib/pricing/tiers.ts).
  - Documented [`PRICING_SOURCES.md`](PRICING_SOURCES.md) and [`MODEL_TIERS.md`](MODEL_TIERS.md).
  - Implemented [`src/lib/calculator/schema.ts`](src/lib/calculator/schema.ts) and [`src/lib/calculator/engine.ts`](src/lib/calculator/engine.ts) applying the 4 optimization levers strictly in fixed order (`model_choice` → `prompt_caching` → `batch_pricing` → `meterline_discount`) to remaining spend so savings are never double-counted.
- **Verification:** `npm run lint`, `npm run typecheck`, and `npm test` (3 files, 12 tests) passed.

---

## 2026-12-19 — Phase 3: Plain-English AI Intake & Fail-Closed Spend Cap

- **What was built:**
  - Installed `@anthropic-ai/sdk` and built fail-closed daily cap checks and usage logging in [`src/lib/ai/spend-cap.ts`](src/lib/ai/spend-cap.ts).
  - Built forced tool-use extraction (`claude-haiku-5-5`) in [`src/lib/ai/intake.ts`](src/lib/ai/intake.ts), API endpoints [`/api/intake`](src/app/api/intake/route.ts) and [`/api/intake/status`](src/app/api/intake/status/route.ts), and [`PROMPTS.md`](PROMPTS.md).
- **Issue & fix:** Updated Anthropic `messages.create()` payload in [`src/lib/ai/intake.ts`](src/lib/ai/intake.ts) to omit `temperature`, which is not accepted in the installed `@anthropic-ai/sdk` `MessageCreateParamsNonStreaming` type.
- **Verification:** `npm run lint`, `npm run typecheck`, and `npm test` (5 files, 25 tests) passed.

---

## 2026-12-19 — Phase 4: Workbench UI, Report Persistence & Email After Results

- **What was built:**
  - Installed `resend` and added [`src/lib/reports/repository.ts`](src/lib/reports/repository.ts), [`src/lib/email/send-report.ts`](src/lib/email/send-report.ts), and [`src/lib/format.ts`](src/lib/format.ts).
  - Created [`POST /api/reports`](src/app/api/reports/route.ts) and [`POST /api/reports/[slug]/email`](src/app/api/reports/[slug]/email/route.ts).
  - Built the Home intake/review workbench ([`src/app/page.tsx`](src/app/page.tsx), [`src/components/WorkloadWorkbench.tsx`](src/components/WorkloadWorkbench.tsx)) and Results page ([`src/app/report/[slug]/page.tsx`](src/app/report/[slug]/page.tsx), [`src/components/ReportActions.tsx`](src/components/ReportActions.tsx)) with non-blocking email capture after results.
- **Verification:** `npm run lint`, `npm run typecheck`, `npm test` (7 files, 32 tests), and `npm run build` passed.

---

## 2026-12-19 — Phase 5: Public Report Metadata & Open Graph Link Previews

- **What was built:**
  - Configured `metadataBase` from `NEXT_PUBLIC_APP_URL` in [`src/app/layout.tsx`](src/app/layout.tsx) and added [`src/app/opengraph-image.tsx`](src/app/opengraph-image.tsx).
  - Added [`src/lib/reports/metadata.ts`](src/lib/reports/metadata.ts), request-deduplicating [`src/app/report/[slug]/get-report.ts`](src/app/report/[slug]/get-report.ts), dynamic `generateMetadata`, and 1200×630 PNG preview generator [`src/app/report/[slug]/opengraph-image.tsx`](src/app/report/[slug]/opengraph-image.tsx).
- **Verification:** `npm run lint`, `npm run typecheck`, `npm test` (8 files, 34 tests), and `npm run build` passed.

---

## 2026-12-19 — Phase 6: Architecture & Test Documentation

- **What was built:**
  - Wrote [`ARCHITECTURE.md`](ARCHITECTURE.md) and [`TESTS.md`](TESTS.md) covering system flow, database tables/RLS, test suite coverage, and live verification steps.
- **Verification:** `npm run lint`, `npm run typecheck`, `npm test` (8 files, 34 tests), and `npm run build` passed.

---

## 2026-12-21 — Gemini Intake Support & Isolated Env Validation

- **What changed:**
  - Added `GEMINI_API_KEY` support (`gemini-2.5-flash` REST `generateContent` with `responseMimeType: "application/json"` and `responseSchema`) to [`src/lib/env.ts`](src/lib/env.ts), [`src/lib/ai/intake.ts`](src/lib/ai/intake.ts), [`.env.example`](.env.example), [`README.md`](README.md), [`PROMPTS.md`](PROMPTS.md), and [`ARCHITECTURE.md`](ARCHITECTURE.md) so plain-English intake works with Google Gemini as well as Anthropic.
  - Isolated `getSupabaseEnv()`, `getEmailEnv()`, `isEmailConfigured()`, and `getPublicAppUrl()` in [`src/lib/env.ts`](src/lib/env.ts) after a `ZodError` on `LLM_DAILY_CAP_USD` caused `POST /api/reports` to fail with HTTP 500; invalid AI cap config now fails closed on AI intake only without disrupting manual reports or email delivery.
  - Noted Supabase CLI v3 behavior: `npx supabase db push` defaults to local Docker Postgres unless `--remote` is passed.
- **Verification:**
  - After Gemini integration: `npm run lint`, `npm run typecheck`, `npm test` (8 files, 36 tests), and `npm run build` passed.
  - After env isolation fix: `npm run lint`, `npm run typecheck`, and `npm test` (8 files, 37 tests) passed.
