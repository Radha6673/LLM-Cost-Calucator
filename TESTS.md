# Tests & Verification

TokenTrim uses **Vitest** for unit tests across pricing integrity, deterministic cost math, fail-closed AI spend limits, report persistence, metadata generation, and email formatting.

## Automated Commands

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## Unit Test Suite

| Test File | What It Verifies |
| --- | --- |
| `src/lib/env.test.ts` | Env defaults, blank string handling, `LLM_DAILY_CAP_USD <= 5` enforcement, and `isAiIntakeConfigured()` fail-closed checks |
| `src/lib/pricing/models.test.ts` | Unique model IDs, non-negative rates, HTTPS source URLs, `YYYY-MM-DD` check dates, and same-provider tier/economy recommendations |
| `src/lib/calculator/engine.test.ts` | Schema rejection of unknown models, no-op baseline accuracy, exact 4-lever fixed-order math without double counting, automatic skip when cache write surcharge exceeds read savings, and determinism |
| `src/lib/ai/spend-cap.test.ts` | Cost calculation from price table, fail-closed availability on missing key / invalid cap / RPC error / thrown exception / non-numeric response / cap reached, plus usage logging |
| `src/lib/ai/intake.test.ts` | Description length bounds (10–4,000 chars), forced `extract_workload` tool-use parsing, rejection of unsupported model IDs, and missing tool-use failure handling |
| `src/lib/reports/repository.test.ts` | URL-safe slug generation, report creation mapping, malformed slug short-circuiting, and public projection omitting `email_recipient` |
| `src/lib/reports/metadata.test.ts` | Canonical URL, Open Graph image URL resolution with `NEXT_PUBLIC_APP_URL`, Twitter card fields, and `noindex` fallback when missing |
| `src/lib/email/send-report.test.ts` | HTML escaping in email bodies, report URL generation, Resend client invocation, and missing email config error |

## Manual Live Verification Checklist

Before deploying or after setting `.env` / `.env.local` and pushing the Supabase migration (`npx supabase db push`):

1. **Manual flow:** Submit a workload on `/` without AI intake and verify redirect to `/report/[slug]` with matching lever math.
2. **AI intake flow:** Enter a plain-English description, click **Extract into form**, confirm assumptions appear and fields remain editable before clicking **Calculate & Save Report**, and verify a row is added to `llm_intake_usage`.
3. **Fail-closed spend cap:** Set `LLM_DAILY_CAP_USD=0` (or exhaust the cap) and verify `/` and `POST /api/intake` switch off AI intake cleanly while the manual form continues working.
4. **Email after results:** Submit an email address on `/report/[slug]` and verify delivery via Resend.
5. **Public link preview:** Open `/report/[slug]/opengraph-image` and verify `og:image` resolves against `NEXT_PUBLIC_APP_URL`.
