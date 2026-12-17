import {
  MODEL_PRICES,
  type ModelPricing,
  type ModelTier,
  requireModelById,
} from "./models";

export interface TierDefinition {
  tier: ModelTier;
  label: string;
  description: string;
}

export const MODEL_TIER_DEFINITIONS: Record<ModelTier, TierDefinition> = {
  frontier: {
    tier: "frontier",
    label: "Frontier",
    description:
      "Highest reasoning depth for complex coding, architecture, and multi-step synthesis.",
  },
  balanced: {
    tier: "balanced",
    label: "Balanced",
    description:
      "Strong everyday quality-to-cost ratio for production agents, RAG, and general chat.",
  },
  economy: {
    tier: "economy",
    label: "Economy",
    description:
      "Low-latency, low-cost models suited for classification, extraction, routing, and simple generation.",
  },
};

export type MeterlineCommitmentTier = "none" | "committed_1y" | "committed_2y" | "enterprise";

export interface MeterlinePlan {
  id: MeterlineCommitmentTier;
  label: string;
  discountRate: number;
  description: string;
}

/**
 * Meterline committed-use API capacity discount tiers (fictional vendor).
 */
export const METERLINE_PLANS: Record<MeterlineCommitmentTier, MeterlinePlan> = {
  none: {
    id: "none",
    label: "No commitment (0%)",
    discountRate: 0,
    description: "Pay-as-you-go list pricing without committed capacity.",
  },
  committed_1y: {
    id: "committed_1y",
    label: "Meterline Growth — 1-Year (15%)",
    discountRate: 0.15,
    description: "15% off remaining API spend with a 1-year monthly minimum commitment.",
  },
  committed_2y: {
    id: "committed_2y",
    label: "Meterline Scale — 2-Year (25%)",
    discountRate: 0.25,
    description: "25% off remaining API spend with a 2-year committed capacity block.",
  },
  enterprise: {
    id: "enterprise",
    label: "Meterline Enterprise — Custom (35%)",
    discountRate: 0.35,
    description: "35% off remaining API spend for high-volume dedicated throughput.",
  },
};

const TIER_RANK: Record<ModelTier, number> = {
  frontier: 3,
  balanced: 2,
  economy: 1,
};

/**
 * Estimates blended per-1M token cost at a typical 4:1 input:output ratio for ordering models.
 */
export function blendedRateScore(model: ModelPricing): number {
  return model.inputPer1M * 0.8 + model.outputPer1M * 0.2;
}

/**
 * Returns the recommended step-down primary model (typically balanced tier within same provider)
 * when stepping down from a frontier model, or the same model if already balanced/economy.
 */
export function getRecommendedTargetModel(currentModelId: string): ModelPricing {
  const current = requireModelById(currentModelId);
  if (TIER_RANK[current.tier] <= 2) {
    return current;
  }

  const sameProviderBalanced = MODEL_PRICES.filter(
    (m) => m.provider === current.provider && m.tier === "balanced"
  ).sort((a, b) => blendedRateScore(a) - blendedRateScore(b));

  if (sameProviderBalanced.length > 0) {
    return sameProviderBalanced[0];
  }

  const sameProviderCheaper = MODEL_PRICES.filter(
    (m) => m.provider === current.provider && blendedRateScore(m) < blendedRateScore(current)
  ).sort((a, b) => blendedRateScore(b) - blendedRateScore(a));

  return sameProviderCheaper[0] ?? current;
}

/**
 * Returns the recommended economy routing model for a given primary/current model,
 * preferring the cheapest economy model from the same provider.
 */
export function getRecommendedEconomyModel(baseModelId: string): ModelPricing {
  const base = requireModelById(baseModelId);

  const sameProviderEconomy = MODEL_PRICES.filter(
    (m) => m.provider === base.provider && m.tier === "economy"
  ).sort((a, b) => blendedRateScore(a) - blendedRateScore(b));

  if (sameProviderEconomy.length > 0) {
    return sameProviderEconomy[0];
  }

  const anyEconomy = MODEL_PRICES.filter((m) => m.tier === "economy").sort(
    (a, b) => blendedRateScore(a) - blendedRateScore(b)
  );
  return anyEconomy[0] ?? base;
}
