import { describe, expect, it } from "vitest";
import { calculateWorkloadCost } from "./engine";
import { workloadInputSchema } from "./schema";

describe("workloadInputSchema", () => {
  it("rejects unknown model IDs", () => {
    const parsed = workloadInputSchema.safeParse({
      currentModelId: "non-existent-model",
      monthlyRequests: 1000,
      avgInputTokensPerRequest: 1000,
      avgOutputTokensPerRequest: 200,
    });
    expect(parsed.success).toBe(false);
  });

  it("applies sensible defaults for optional fields", () => {
    const parsed = workloadInputSchema.parse({
      currentModelId: "gpt-4o",
      monthlyRequests: 1000,
      avgInputTokensPerRequest: 500,
      avgOutputTokensPerRequest: 100,
    });
    expect(parsed.workloadName).toBe("Untitled Workload");
    expect(parsed.routedToEconomyPercent).toBe(0);
    expect(parsed.cacheableInputPercent).toBe(0);
    expect(parsed.batchEligiblePercent).toBe(0);
    expect(parsed.meterlinePlan).toBe("none");
  });
});

describe("calculateWorkloadCost", () => {
  it("computes exact baseline and zero savings when no levers are active", () => {
    // 1,000 req * 1,000 in = 1M input tokens ($2.50 on gpt-4o)
    // 1,000 req * 1,000 out = 1M output tokens ($10.00 on gpt-4o)
    const result = calculateWorkloadCost({
      workloadName: "No-op Baseline",
      currentModelId: "gpt-4o",
      targetModelId: "gpt-4o",
      monthlyRequests: 1_000,
      avgInputTokensPerRequest: 1_000,
      avgOutputTokensPerRequest: 1_000,
      routedToEconomyPercent: 0,
      cacheableInputPercent: 0,
      cacheHitRatePercent: 0,
      batchEligiblePercent: 0,
      meterlinePlan: "none",
    });

    expect(result.baselineMonthlyUsd).toBeCloseTo(12.5, 6);
    expect(result.finalMonthlyUsd).toBeCloseTo(12.5, 6);
    expect(result.totalMonthlySavingsUsd).toBeCloseTo(0, 6);
    expect(result.levers.map((l) => l.id)).toEqual([
      "model_choice",
      "prompt_caching",
      "batch_pricing",
      "meterline_discount",
    ]);
  });

  it("applies levers strictly in fixed order without double counting", () => {
    // 1,000,000 requests/mo, 2,000 input, 500 output -> 2,000M input, 500M output
    // Baseline on claude-opus-5-5 ($4/1M in, $20/1M out):
    //   2000 * 4 + 500 * 20 = 8,000 + 10,000 = $18,000
    // Lever 1: target claude-sonnet-5-5 ($2/1M in, $10/1M out) + 50% routed to claude-haiku-5-5 ($0.10/1M in, $0.50/1M out)
    //   50% sonnet = 0.5 * (2000*2 + 500*10) = 0.5 * 9,000 = $4,500
    //   50% haiku  = 0.5 * (2000*0.1 + 500*0.5) = 0.5 * 450 = $225
    //   After Lever 1 = $4,725 (saving = $13,275)
    // Lever 2: 50% cacheable input, 80% hit rate
    //   On sonnet: 50% uncached (1000M * 2 = 2000), 40% hit (800M * 0.1 = 80), 10% write (200M * 2.5 = 500) => input 2580 + output 5000 = 7580 -> 50% share = $3,790
    //   On haiku:  50% uncached (1000M * 0.1 = 100), 40% hit (800M * 0.01 = 8), 10% write (200M * 0.125 = 25) => input 133 + output 250 = 383 -> 50% share = $191.50
    //   After Lever 2 = $3,981.50 (saving = $743.50)
    // Lever 3: 40% batch eligible (50% off -> 0.80x multiplier on remaining $3,981.50)
    //   After Lever 3 = 3981.50 * 0.8 = $3,185.20 (saving = $796.30)
    // Lever 4: Meterline 2-Year (25% off remaining $3,185.20)
    //   Final = 3185.20 * 0.75 = $2,388.90 (saving = $796.30)
    const result = calculateWorkloadCost({
      workloadName: "Support Agent",
      currentModelId: "claude-opus-5-5",
      targetModelId: "claude-sonnet-5-5",
      economyModelId: "claude-haiku-5-5",
      monthlyRequests: 1_000_000,
      avgInputTokensPerRequest: 2_000,
      avgOutputTokensPerRequest: 500,
      routedToEconomyPercent: 50,
      cacheableInputPercent: 50,
      cacheHitRatePercent: 80,
      batchEligiblePercent: 40,
      meterlinePlan: "committed_2y",
    });

    expect(result.baselineMonthlyUsd).toBeCloseTo(18_000, 6);
    expect(result.levers[0].costAfterUsd).toBeCloseTo(4_725, 6);
    expect(result.levers[0].savingsUsd).toBeCloseTo(13_275, 6);
    expect(result.levers[1].costAfterUsd).toBeCloseTo(3_981.5, 6);
    expect(result.levers[1].savingsUsd).toBeCloseTo(743.5, 6);
    expect(result.levers[2].costAfterUsd).toBeCloseTo(3_185.2, 6);
    expect(result.levers[2].savingsUsd).toBeCloseTo(796.3, 6);
    expect(result.levers[3].costAfterUsd).toBeCloseTo(2_388.9, 6);
    expect(result.levers[3].savingsUsd).toBeCloseTo(796.3, 6);
    expect(result.finalMonthlyUsd).toBeCloseTo(2_388.9, 6);

    const sumOfLeverSavings = result.levers.reduce((sum, lever) => sum + lever.savingsUsd, 0);
    expect(result.baselineMonthlyUsd - sumOfLeverSavings).toBeCloseTo(result.finalMonthlyUsd, 6);
    expect(result.totalAnnualSavingsUsd).toBeCloseTo(result.totalMonthlySavingsUsd * 12, 6);
  });

  it("skips prompt caching when low hit rate makes write surcharge more expensive", () => {
    // Anthropic cache write is 1.25x, read is 0.05x. At 5% hit rate:
    // 0.05 * 0.05 + 0.95 * 1.25 = 1.19x > 1.0x uncached!
    const result = calculateWorkloadCost({
      currentModelId: "claude-sonnet-5-5",
      targetModelId: "claude-sonnet-5-5",
      monthlyRequests: 10_000,
      avgInputTokensPerRequest: 2_000,
      avgOutputTokensPerRequest: 0,
      cacheableInputPercent: 100,
      cacheHitRatePercent: 5,
    });

    expect(result.levers[1].savingsUsd).toBe(0);
    expect(result.levers[1].detail).toContain("caching skipped");
  });

  it("is deterministic across repeated calls", () => {
    const input = {
      currentModelId: "gemini-2.5-pro",
      monthlyRequests: 250_000,
      avgInputTokensPerRequest: 1_500,
      avgOutputTokensPerRequest: 400,
      routedToEconomyPercent: 30,
      cacheableInputPercent: 60,
      cacheHitRatePercent: 85,
      batchEligiblePercent: 25,
      meterlinePlan: "committed_1y" as const,
    };

    expect(calculateWorkloadCost(input)).toEqual(calculateWorkloadCost(input));
  });
});
