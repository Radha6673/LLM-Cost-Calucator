export type ProviderId = "anthropic" | "openai" | "google";

export type ModelTier = "frontier" | "balanced" | "economy";

export interface ModelPricing {
  id: string;
  provider: ProviderId;
  displayName: string;
  tier: ModelTier;
  /** Standard input price in USD per 1M tokens */
  inputPer1M: number;
  /** Standard output price in USD per 1M tokens */
  outputPer1M: number;
  /** Cached input read price in USD per 1M tokens */
  cacheReadPer1M: number;
  /** Cache write price in USD per 1M tokens (equals inputPer1M when no write surcharge) */
  cacheWritePer1M: number;
  /** Batch API fractional discount (e.g. 0.50 = 50% off) */
  batchDiscountRate: number;
  supportsCaching: boolean;
  supportsBatch: boolean;
  sourceUrl: string;
  checkedAt: string;
  notes?: string;
}

export const PRICING_LAST_CHECKED = "2026-12-17";

/**
 * Hand-maintained LLM API price table (USD per 1M tokens).
 * Every entry records an official pricing source URL and check date so changes remain reviewable.
 */
export const MODEL_PRICES: readonly ModelPricing[] = [
  // Anthropic Claude
  {
    id: "claude-opus-5-5",
    provider: "anthropic",
    displayName: "Claude Opus 5.5",
    tier: "frontier",
    inputPer1M: 4.0,
    outputPer1M: 20.0,
    cacheReadPer1M: 0.2,
    cacheWritePer1M: 5.0, // 1.25x base input (5-minute TTL)
    batchDiscountRate: 0.5,
    supportsCaching: true,
    supportsBatch: true,
    sourceUrl: "https://www.anthropic.com/pricing#api",
    checkedAt: PRICING_LAST_CHECKED,
    notes: "5-minute TTL cache write rate (1.25x); 0.05x cache read.",
  },
  {
    id: "claude-sonnet-5-5",
    provider: "anthropic",
    displayName: "Claude Sonnet 5.5",
    tier: "balanced",
    inputPer1M: 2.0,
    outputPer1M: 10.0,
    cacheReadPer1M: 0.1,
    cacheWritePer1M: 2.5, // 1.25x base input (5-minute TTL)
    batchDiscountRate: 0.5,
    supportsCaching: true,
    supportsBatch: true,
    sourceUrl: "https://www.anthropic.com/pricing#api",
    checkedAt: PRICING_LAST_CHECKED,
    notes: "5-minute TTL cache write rate (1.25x); 0.05x cache read.",
  },
  {
    id: "claude-haiku-5-5",
    provider: "anthropic",
    displayName: "Claude Haiku 5.5",
    tier: "economy",
    inputPer1M: 0.1,
    outputPer1M: 0.5,
    cacheReadPer1M: 0.01,
    cacheWritePer1M: 0.125, // 1.25x base input (5-minute TTL)
    batchDiscountRate: 0.5,
    supportsCaching: true,
    supportsBatch: true,
    sourceUrl: "https://www.anthropic.com/pricing#api",
    checkedAt: PRICING_LAST_CHECKED,
    notes: "Prompts <= 100K tokens tier; 5-minute TTL cache write rate (1.25x).",
  },

  // OpenAI GPT
  {
    id: "gpt-4o",
    provider: "openai",
    displayName: "GPT-4o",
    tier: "frontier",
    inputPer1M: 2.5,
    outputPer1M: 10.0,
    cacheReadPer1M: 1.25,
    cacheWritePer1M: 2.5, // Automatic prompt caching has no write surcharge
    batchDiscountRate: 0.5,
    supportsCaching: true,
    supportsBatch: true,
    sourceUrl: "https://openai.com/api/pricing/",
    checkedAt: PRICING_LAST_CHECKED,
    notes: "Automatic prompt caching (50% cache read discount, no write surcharge).",
  },
  {
    id: "gpt-4.1",
    provider: "openai",
    displayName: "GPT-4.1",
    tier: "balanced",
    inputPer1M: 2.0,
    outputPer1M: 8.0,
    cacheReadPer1M: 0.5,
    cacheWritePer1M: 2.0,
    batchDiscountRate: 0.5,
    supportsCaching: true,
    supportsBatch: true,
    sourceUrl: "https://openai.com/api/pricing/",
    checkedAt: PRICING_LAST_CHECKED,
    notes: "75% cached input discount with no cache write surcharge.",
  },
  {
    id: "gpt-4.1-mini",
    provider: "openai",
    displayName: "GPT-4.1 mini",
    tier: "economy",
    inputPer1M: 0.4,
    outputPer1M: 1.6,
    cacheReadPer1M: 0.1,
    cacheWritePer1M: 0.4,
    batchDiscountRate: 0.5,
    supportsCaching: true,
    supportsBatch: true,
    sourceUrl: "https://openai.com/api/pricing/",
    checkedAt: PRICING_LAST_CHECKED,
    notes: "75% cached input discount with no cache write surcharge.",
  },
  {
    id: "gpt-4o-mini",
    provider: "openai",
    displayName: "GPT-4o mini",
    tier: "economy",
    inputPer1M: 0.15,
    outputPer1M: 0.6,
    cacheReadPer1M: 0.075,
    cacheWritePer1M: 0.15,
    batchDiscountRate: 0.5,
    supportsCaching: true,
    supportsBatch: true,
    sourceUrl: "https://openai.com/api/pricing/",
    checkedAt: PRICING_LAST_CHECKED,
  },
  {
    id: "gpt-4.1-nano",
    provider: "openai",
    displayName: "GPT-4.1 nano",
    tier: "economy",
    inputPer1M: 0.1,
    outputPer1M: 0.4,
    cacheReadPer1M: 0.025,
    cacheWritePer1M: 0.1,
    batchDiscountRate: 0.5,
    supportsCaching: true,
    supportsBatch: true,
    sourceUrl: "https://openai.com/api/pricing/",
    checkedAt: PRICING_LAST_CHECKED,
  },

  // Google Gemini
  {
    id: "gemini-2.5-pro",
    provider: "google",
    displayName: "Gemini 2.5 Pro",
    tier: "frontier",
    inputPer1M: 1.25,
    outputPer1M: 10.0,
    cacheReadPer1M: 0.125,
    cacheWritePer1M: 1.25,
    batchDiscountRate: 0.5,
    supportsCaching: true,
    supportsBatch: true,
    sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    checkedAt: PRICING_LAST_CHECKED,
    notes: "Prompts <= 200K tokens tier; explicit context storage fee excluded.",
  },
  {
    id: "gemini-2.5-flash",
    provider: "google",
    displayName: "Gemini 2.5 Flash",
    tier: "economy",
    inputPer1M: 0.3,
    outputPer1M: 2.5,
    cacheReadPer1M: 0.03,
    cacheWritePer1M: 0.3,
    batchDiscountRate: 0.5,
    supportsCaching: true,
    supportsBatch: true,
    sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    checkedAt: PRICING_LAST_CHECKED,
  },
] as const;

const MODEL_MAP = new Map<string, ModelPricing>(MODEL_PRICES.map((model) => [model.id, model]));

export const DEFAULT_CURRENT_MODEL_ID = "claude-opus-5-5";

export function getModelById(id: string): ModelPricing | undefined {
  return MODEL_MAP.get(id);
}

export function requireModelById(id: string): ModelPricing {
  const model = MODEL_MAP.get(id);
  if (!model) {
    throw new Error(`Unknown model ID: "${id}"`);
  }
  return model;
}

export function listModelsByProvider(provider: ProviderId): ModelPricing[] {
  return MODEL_PRICES.filter((model) => model.provider === provider);
}
