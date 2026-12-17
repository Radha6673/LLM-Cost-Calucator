# Model Tiers & Routing

TokenTrim groups models into three capability tiers in [`src/lib/pricing/tiers.ts`](src/lib/pricing/tiers.ts) to power the **Model choice & routing** lever.

## Tier Definitions

| Tier | Purpose | Models in Repo |
| --- | --- | --- |
| **Frontier** | Complex multi-step reasoning, system architecture, hard code synthesis | `claude-opus-5-5`, `gpt-4o`, `gemini-2.5-pro` |
| **Balanced** | Production agents, RAG, customer-facing chat, everyday code generation | `claude-sonnet-5-5`, `gpt-4.1` |
| **Economy** | Classification, structured extraction, routing, summarization, simple Q&A | `claude-haiku-5-5`, `gpt-4.1-mini`, `gpt-4o-mini`, `gpt-4.1-nano`, `gemini-2.5-flash` |

## How Model Choice & Routing Work Together

1. **Step-down target model:** Workloads starting on a `frontier` model can step down their primary model to a `balanced` (or `economy`) model. By default, TokenTrim keeps the step-down within the same provider (e.g. `claude-opus-5-5` → `claude-sonnet-5-5`), though users can select any target model in the form.
2. **Complexity routing split (`routedToEconomyPercent`):** Even when a workload needs a stronger primary model for hard requests, a percentage of requests (`0–100%`) can be routed to an `economy` model (defaulting to the cheapest economy model from the primary model's provider, e.g. `claude-haiku-5-5`, `gpt-4.1-nano`, or `gemini-2.5-flash`).
3. **Combined in Lever 1:** Model step-down and routing split are evaluated together as the first lever before prompt caching, batch pricing, and Meterline committed capacity are applied to the remaining cost.
