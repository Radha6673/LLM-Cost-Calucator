# Architecture

TokenTrim is a Next.js App Router application backed by Supabase (PostgreSQL), Anthropic Claude (optional plain-English intake), and Resend (optional report email delivery).

## Request & Data Flow

```text
User (/)
  ├─► [Optional] POST /api/intake
  │     ├─► checkAiIntakeAvailability() ──► Supabase RPC get_daily_llm_spend_usd
  │     │     └─► Fail-closed if missing key, DB error, or spent >= LLM_DAILY_CAP_USD (<= $5)
  │     ├─► extractWorkloadFromDescription() ──► Gemini (gemini-2.5-flash) or Anthropic (claude-haiku-5-5)
  │     ├─► recordAiIntakeUsage() ──► Supabase table llm_intake_usage
  │     └─► Returns { fields, assumptions } to pre-fill the review form (no math yet)
  │
  └─► POST /api/reports
        ├─► Validates input via workloadInputSchema (Zod)
        ├─► calculateWorkloadCost() (deterministic fixed-order engine)
        ├─► createReport() ──► Supabase table reports
        └─► Redirects to /report/[slug]

Public Report (/report/[slug])
  ├─► Server-rendered breakdown + dynamic Open Graph image (/report/[slug]/opengraph-image)
  └─► [Optional] POST /api/reports/[slug]/email ──► Resend ──► marks email_sent_at
```

## Key Modules

| Area | Path | Responsibility |
| --- | --- | --- |
| Env & Guardrails | `src/lib/env.ts` | Zod validation for env vars; caps `LLM_DAILY_CAP_USD` at `$5` |
| Supabase Admin | `src/lib/supabase/server.ts` | Server-only `SUPABASE_SERVICE_ROLE_KEY` client |
| Price Table & Tiers | `src/lib/pricing/models.ts`, `src/lib/pricing/tiers.ts` | Hand-maintained per-1M rates, official URLs, tier recommendations, Meterline plans |
| Cost Engine | `src/lib/calculator/schema.ts`, `src/lib/calculator/engine.ts` | Deterministic 4-lever sequential math (Model & routing → Caching → Batch → Meterline) |
| AI Intake & Cap | `src/lib/ai/spend-cap.ts`, `src/lib/ai/intake.ts` | Fail-closed daily spend check, usage logging, forced tool-use extraction |
| Reports & OG | `src/lib/reports/repository.ts`, `src/lib/reports/metadata.ts` | Report persistence by URL-safe slug and dynamic SEO/OG metadata |
| Email Delivery | `src/lib/email/send-report.ts` | Escaped HTML + plain-text report summary via Resend |
| UI & Routes | `src/app/page.tsx`, `src/app/report/[slug]/page.tsx`, `src/app/api/*` | Intake workbench, public report view, OG image routes, and JSON APIs |

## Database Schema

Defined in [`supabase/migrations/20261217000000_init_tokentrim.sql`](supabase/migrations/20261217000000_init_tokentrim.sql):

- **`reports`**: Stores `slug` (unique), `workload_input` (`jsonb`), `calculation_result` (`jsonb`), `source` (`manual` | `ai_intake`), optional `email_recipient`, `email_sent_at`, and `created_at`.
- **`llm_intake_usage`**: Tracks `usage_date` (UTC), `model`, `input_tokens`, `output_tokens`, and `cost_usd`.
- **`get_daily_llm_spend_usd(p_date)`**: SQL function returning total UTC daily intake spend for fail-closed cap enforcement.
- **RLS**: Enabled on both tables with no anonymous policies; all access happens server-side through the service role key.
