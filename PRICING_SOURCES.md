# Pricing Sources

TokenTrim uses a hand-maintained price table in [`src/lib/pricing/models.ts`](src/lib/pricing/models.ts). All rates are in **USD per 1 million tokens (1M)** and include an official source URL and check date so every pricing update is explicit and reviewable in git.

**Last checked:** `2026-12-17`

## Model Price Table

| Model | Provider | Tier | Input / 1M | Output / 1M | Cache Read / 1M | Cache Write / 1M | Batch Discount | Official Source |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| Claude Opus 5.5 (`claude-opus-5-5`) | Anthropic | Frontier | \$4.00 | \$20.00 | \$0.20 | \$5.00 | 50% | https://www.anthropic.com/pricing#api |
| Claude Sonnet 5.5 (`claude-sonnet-5-5`) | Anthropic | Balanced | \$2.00 | \$10.00 | \$0.10 | \$2.50 | 50% | https://www.anthropic.com/pricing#api |
| Claude Haiku 5.5 (`claude-haiku-5-5`) | Anthropic | Economy | \$0.10 | \$0.50 | \$0.01 | \$0.125 | 50% | https://www.anthropic.com/pricing#api |
| GPT-4o (`gpt-4o`) | OpenAI | Frontier | \$2.50 | \$10.00 | \$1.25 | \$2.50 | 50% | https://openai.com/api/pricing/ |
| GPT-4.1 (`gpt-4.1`) | OpenAI | Balanced | \$2.00 | \$8.00 | \$0.50 | \$2.00 | 50% | https://openai.com/api/pricing/ |
| GPT-4.1 mini (`gpt-4.1-mini`) | OpenAI | Economy | \$0.40 | \$1.60 | \$0.10 | \$0.40 | 50% | https://openai.com/api/pricing/ |
| GPT-4o mini (`gpt-4o-mini`) | OpenAI | Economy | \$0.15 | \$0.60 | \$0.075 | \$0.15 | 50% | https://openai.com/api/pricing/ |
| GPT-4.1 nano (`gpt-4.1-nano`) | OpenAI | Economy | \$0.10 | \$0.40 | \$0.025 | \$0.10 | 50% | https://openai.com/api/pricing/ |
| Gemini 2.5 Pro (`gemini-2.5-pro`) | Google | Frontier | \$1.25 | \$10.00 | \$0.125 | \$1.25 | 50% | https://ai.google.dev/gemini-api/docs/pricing |
| Gemini 2.5 Flash (`gemini-2.5-flash`) | Google | Economy | \$0.30 | \$2.50 | \$0.03 | \$0.30 | 50% | https://ai.google.dev/gemini-api/docs/pricing |

## Pricing Assumptions & Notes

1. **Anthropic prompt caching:** Uses the 5-minute TTL cache write multiplier ($1.25\times$ base input) and $0.05\times$ (Opus/Sonnet) or $0.10\times$ (Haiku $\le 100\text{K}$) cache read rates.
2. **Anthropic Haiku 5.5 & Gemini 2.5 Pro prompt-length brackets:** Rates above reflect standard context brackets ($\le 100\text{K}$ tokens for Haiku 5.5; $\le 200\text{K}$ tokens for Gemini 2.5 Pro). Explicit Gemini cache storage fees (hourly per-1M token retention) are excluded from per-request token math.
3. **OpenAI prompt caching:** Uses automatic prefix caching with no cache write surcharge (`cacheWritePer1M = inputPer1M`).
4. **Batch APIs:** Anthropic Message Batches, OpenAI Batch API, and Google Gemini Batch API each apply a 50% token discount for asynchronous workloads.
5. **Meterline committed capacity:** Meterline is a fictional committed-capacity provider; its discount tiers (`0%`, `15%`, `25%`, `35%`) are defined in [`src/lib/pricing/tiers.ts`](src/lib/pricing/tiers.ts).
