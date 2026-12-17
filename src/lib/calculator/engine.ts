import {
  PRICING_LAST_CHECKED,
  type ModelPricing,
  requireModelById,
} from "@/lib/pricing/models";
import {
  METERLINE_PLANS,
  type MeterlineCommitmentTier,
  getRecommendedEconomyModel,
  getRecommendedTargetModel,
} from "@/lib/pricing/tiers";
import {
  type ParsedWorkloadInput,
  type WorkloadInput,
  workloadInputSchema,
} from "./schema";

export type LeverId =
  | "model_choice"
  | "prompt_caching"
  | "batch_pricing"
  | "meterline_discount";

export interface LeverBreakdown {
  id: LeverId;
  order: 1 | 2 | 3 | 4;
  label: string;
  costBeforeUsd: number;
  costAfterUsd: number;
  savingsUsd: number;
  savingsPercentOfBaseline: number;
  savingsPercentOfRemaining: number;
  detail: string;
}

export interface CalculationResult {
  workloadName: string;
  pricingCheckedAt: string;
  totalMonthlyInputTokens: number;
  totalMonthlyOutputTokens: number;
  baselineMonthlyUsd: number;
  finalMonthlyUsd: number;
  totalMonthlySavingsUsd: number;
  totalSavingsPercent: number;
  baselineAnnualUsd: number;
  finalAnnualUsd: number;
  totalAnnualSavingsUsd: number;
  resolvedModels: {
    currentModelId: string;
    currentModelName: string;
    targetModelId: string;
    targetModelName: string;
    economyModelId: string;
    economyModelName: string;
    routedToEconomyPercent: number;
    meterlinePlan: MeterlineCommitmentTier;
    meterlinePlanLabel: string;
  };
  levers: [LeverBreakdown, LeverBreakdown, LeverBreakdown, LeverBreakdown];
}

interface MixCostParams {
  primaryModel: ModelPricing;
  economyModel: ModelPricing;
  routedShare: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  cacheableShare: number;
  cacheHitShare: number;
  batchShare: number;
}

function computeSingleModelCost(
  model: ModelPricing,
  inputTokens: number,
  outputTokens: number,
  cacheableShare: number,
  cacheHitShare: number,
  batchShare: number
): { costUsd: number; cachingBeneficial: boolean } {
  if (inputTokens === 0 && outputTokens === 0) {
    return { costUsd: 0, cachingBeneficial: false };
  }

  const uncachedInputUsd = (inputTokens / 1_000_000) * model.inputPer1M;
  let effectiveInputUsd = uncachedInputUsd;
  let cachingBeneficial = false;

  if (model.supportsCaching && cacheableShare > 0 && cacheHitShare > 0) {
    const cacheableTokens = inputTokens * cacheableShare;
    const uncacheableTokens = inputTokens - cacheableTokens;
    const cacheHitTokens = cacheableTokens * cacheHitShare;
    const cacheWriteTokens = cacheableTokens - cacheHitTokens;

    const cachedCandidateUsd =
      (uncacheableTokens / 1_000_000) * model.inputPer1M +
      (cacheHitTokens / 1_000_000) * model.cacheReadPer1M +
      (cacheWriteTokens / 1_000_000) * model.cacheWritePer1M;

    if (cachedCandidateUsd < uncachedInputUsd) {
      effectiveInputUsd = cachedCandidateUsd;
      cachingBeneficial = true;
    }
  }

  const outputUsd = (outputTokens / 1_000_000) * model.outputPer1M;
  const preBatchUsd = effectiveInputUsd + outputUsd;

  const batchFactor =
    model.supportsBatch && batchShare > 0 ? 1 - batchShare * model.batchDiscountRate : 1;

  return {
    costUsd: preBatchUsd * batchFactor,
    cachingBeneficial,
  };
}

function computeMixCost(params: MixCostParams): { costUsd: number; cachingBeneficial: boolean } {
  const primaryShare = 1 - params.routedShare;

  const primary = computeSingleModelCost(
    params.primaryModel,
    params.totalInputTokens * primaryShare,
    params.totalOutputTokens * primaryShare,
    params.cacheableShare,
    params.cacheHitShare,
    params.batchShare
  );

  if (params.routedShare === 0) {
    return primary;
  }

  const economy = computeSingleModelCost(
    params.economyModel,
    params.totalInputTokens * params.routedShare,
    params.totalOutputTokens * params.routedShare,
    params.cacheableShare,
    params.cacheHitShare,
    params.batchShare
  );

  return {
    costUsd: primary.costUsd + economy.costUsd,
    cachingBeneficial: primary.cachingBeneficial || economy.cachingBeneficial,
  };
}

function buildLever(
  id: LeverId,
  order: 1 | 2 | 3 | 4,
  label: string,
  costBeforeUsd: number,
  costAfterUsd: number,
  baselineMonthlyUsd: number,
  detail: string
): LeverBreakdown {
  const savingsUsd = costBeforeUsd - costAfterUsd;
  return {
    id,
    order,
    label,
    costBeforeUsd,
    costAfterUsd,
    savingsUsd,
    savingsPercentOfBaseline: baselineMonthlyUsd > 0 ? (savingsUsd / baselineMonthlyUsd) * 100 : 0,
    savingsPercentOfRemaining: costBeforeUsd > 0 ? (savingsUsd / costBeforeUsd) * 100 : 0,
    detail,
  };
}

/**
 * Deterministically computes monthly and annual LLM spend and savings across TokenTrim's
 * fixed lever order:
 *   1. Model choice & routing
 *   2. Prompt caching
 *   3. Batch pricing
 *   4. Meterline committed capacity
 *
 * Each lever applies strictly to the cost remaining after the previous lever, preventing
 * double counting.
 */
export function calculateWorkloadCost(rawInput: WorkloadInput): CalculationResult {
  const input: ParsedWorkloadInput = workloadInputSchema.parse(rawInput);

  const currentModel = requireModelById(input.currentModelId);
  const targetModel = input.targetModelId
    ? requireModelById(input.targetModelId)
    : getRecommendedTargetModel(currentModel.id);
  const economyModel = input.economyModelId
    ? requireModelById(input.economyModelId)
    : getRecommendedEconomyModel(targetModel.id);
  const meterlinePlan = METERLINE_PLANS[input.meterlinePlan];

  const totalMonthlyInputTokens = input.monthlyRequests * input.avgInputTokensPerRequest;
  const totalMonthlyOutputTokens = input.monthlyRequests * input.avgOutputTokensPerRequest;

  const routedShare = input.routedToEconomyPercent / 100;
  const cacheableShare = input.cacheableInputPercent / 100;
  const cacheHitShare = input.cacheHitRatePercent / 100;
  const batchShare = input.batchEligiblePercent / 100;

  // Stage 0: Unoptimized baseline on current model
  const baselineMonthlyUsd = computeMixCost({
    primaryModel: currentModel,
    economyModel,
    routedShare: 0,
    totalInputTokens: totalMonthlyInputTokens,
    totalOutputTokens: totalMonthlyOutputTokens,
    cacheableShare: 0,
    cacheHitShare: 0,
    batchShare: 0,
  }).costUsd;

  // Stage 1: Model choice & economy routing
  const afterModelChoiceUsd = computeMixCost({
    primaryModel: targetModel,
    economyModel,
    routedShare,
    totalInputTokens: totalMonthlyInputTokens,
    totalOutputTokens: totalMonthlyOutputTokens,
    cacheableShare: 0,
    cacheHitShare: 0,
    batchShare: 0,
  }).costUsd;

  const modelDetailParts: string[] = [];
  if (targetModel.id !== currentModel.id) {
    modelDetailParts.push(`Primary ${currentModel.displayName} → ${targetModel.displayName}`);
  } else {
    modelDetailParts.push(`Primary stays on ${targetModel.displayName}`);
  }
  if (input.routedToEconomyPercent > 0) {
    modelDetailParts.push(
      `${input.routedToEconomyPercent}% routed to ${economyModel.displayName}`
    );
  }

  const lever1 = buildLever(
    "model_choice",
    1,
    "Model choice & routing",
    baselineMonthlyUsd,
    afterModelChoiceUsd,
    baselineMonthlyUsd,
    modelDetailParts.join("; ")
  );

  // Stage 2: Prompt caching applied to Stage 1 model mix
  const stage2 = computeMixCost({
    primaryModel: targetModel,
    economyModel,
    routedShare,
    totalInputTokens: totalMonthlyInputTokens,
    totalOutputTokens: totalMonthlyOutputTokens,
    cacheableShare,
    cacheHitShare,
    batchShare: 0,
  });
  const afterCachingUsd = stage2.costUsd;

  const cachingDetail =
    input.cacheableInputPercent === 0 || input.cacheHitRatePercent === 0
      ? "Prompt caching disabled (0% cacheable prefix or 0% hit rate)"
      : stage2.cachingBeneficial
        ? `${input.cacheableInputPercent}% cacheable prefix at ${input.cacheHitRatePercent}% cache hit rate`
        : "Hit rate too low to offset cache write cost; caching skipped";

  const lever2 = buildLever(
    "prompt_caching",
    2,
    "Prompt caching",
    afterModelChoiceUsd,
    afterCachingUsd,
    baselineMonthlyUsd,
    cachingDetail
  );

  // Stage 3: Batch pricing applied to remaining cost after caching
  const afterBatchUsd = computeMixCost({
    primaryModel: targetModel,
    economyModel,
    routedShare,
    totalInputTokens: totalMonthlyInputTokens,
    totalOutputTokens: totalMonthlyOutputTokens,
    cacheableShare,
    cacheHitShare,
    batchShare,
  }).costUsd;

  const batchDetail =
    input.batchEligiblePercent > 0
      ? `${input.batchEligiblePercent}% async workload via 50%-off Batch API`
      : "No batch-eligible traffic";

  const lever3 = buildLever(
    "batch_pricing",
    3,
    "Batch pricing",
    afterCachingUsd,
    afterBatchUsd,
    baselineMonthlyUsd,
    batchDetail
  );

  // Stage 4: Meterline committed capacity discount applied to remaining cost after batch
  const finalMonthlyUsd = afterBatchUsd * (1 - meterlinePlan.discountRate);

  const lever4 = buildLever(
    "meterline_discount",
    4,
    "Meterline committed capacity",
    afterBatchUsd,
    finalMonthlyUsd,
    baselineMonthlyUsd,
    meterlinePlan.label
  );

  const totalMonthlySavingsUsd = baselineMonthlyUsd - finalMonthlyUsd;

  return {
    workloadName: input.workloadName,
    pricingCheckedAt: PRICING_LAST_CHECKED,
    totalMonthlyInputTokens,
    totalMonthlyOutputTokens,
    baselineMonthlyUsd,
    finalMonthlyUsd,
    totalMonthlySavingsUsd,
    totalSavingsPercent:
      baselineMonthlyUsd > 0 ? (totalMonthlySavingsUsd / baselineMonthlyUsd) * 100 : 0,
    baselineAnnualUsd: baselineMonthlyUsd * 12,
    finalAnnualUsd: finalMonthlyUsd * 12,
    totalAnnualSavingsUsd: totalMonthlySavingsUsd * 12,
    resolvedModels: {
      currentModelId: currentModel.id,
      currentModelName: currentModel.displayName,
      targetModelId: targetModel.id,
      targetModelName: targetModel.displayName,
      economyModelId: economyModel.id,
      economyModelName: economyModel.displayName,
      routedToEconomyPercent: input.routedToEconomyPercent,
      meterlinePlan: meterlinePlan.id,
      meterlinePlanLabel: meterlinePlan.label,
    },
    levers: [lever1, lever2, lever3, lever4],
  };
}
