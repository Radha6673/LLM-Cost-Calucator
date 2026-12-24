# TokenTrim

TokenTrim is a free web app that shows engineers and founders what they spend on LLM APIs and where they could spend less. Describe your workload in plain English or fill in a form, and get a cost breakdown covering cheaper models, prompt caching, batch pricing, routing and committed capacity. It is built for Meterline, a fictional company that sells discounted committed-use API capacity.

**Live app:** https://llm-cost-calucator.vercel.app  
**Demo video:** [Watch demo video](assets/demo.mp4)

## Screenshots

1. **Workload intake (plain English & presets)**

![Plain-English workload intake](assets/screenshot-1-intake.png)

2. **Parameters & cost-saving levers**

![Parameters and cost-saving levers form](assets/screenshot-2-parameters.png)

## Quick start

### Requirements

- Node.js (current LTS) and npm
- A Supabase project
- A Resend account
- A Gemini API key or Anthropic API key (optional: the manual form works without them)

### Install and run

```bash
git clone <TODO: repo URL>
cd <TODO: repo folder>
npm install
cp .env.example .env.local   # then fill in the values
npx supabase link --project-ref <your-project-ref>
npx supabase db push
npm run dev
```

The app runs at http://localhost:3000.

### Checks

```bash
npm run lint
npm run typecheck
npm test
```

### Environment variables

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_APP_URL` | Base URL for report links and preview images |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only database key |
| `RESEND_API_KEY` | Sends the report email |
| `EMAIL_FROM` | Verified sender address |
| `GEMINI_API_KEY` | Server-only Gemini key for plain-English intake (preferred if set) |
| `ANTHROPIC_API_KEY` | Server-only Anthropic key for plain-English intake (fallback if Gemini key is unset) |
| `LLM_DAILY_CAP_USD` | Daily intake spend limit (at most 5) |

### Deploy

1. Import the GitHub repo into Vercel.
2. Add the variables above in the project settings.
3. Run `npx supabase db push` against the production database.
4. Deploy, then check intake, email, a public report and its link preview on the live URL.

## Decisions

1. **Deterministic cost math.** The LLM only turns descriptions into form fields, which you review before anything is calculated. This adds a step, but the numbers are repeatable and testable.
2. **Hand-maintained price table.** Prices live in the repo, each with an official source and check date. They can go stale, but every change is reviewable.
3. **One fixed lever order.** Model choice comes first, then caching, batch and the Meterline discount, each applied to what remains. This may miss the best combination in some cases, but it avoids counting a saving twice.
4. **Email after results.** Fewer visitors may leave an address, but nobody has to trust the tool before seeing what it does.
5. **Fail closed on the spend cap.** When the daily limit is reached, or spend can't be checked, AI intake switches off and the manual form stays available. Some visitors lose convenience, but the bill stays bounded.

## More documentation

- [Architecture](ARCHITECTURE.md)
- [Tests](TESTS.md)
- [Pricing sources](PRICING_SOURCES.md)
- [Model tiers](MODEL_TIERS.md)
- [Prompts](PROMPTS.md)
- [Build log](BUILD_LOG.md)