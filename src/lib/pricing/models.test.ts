import { describe, expect, it } from "vitest";
import { MODEL_PRICES, getModelById } from "./models";
import {
  getRecommendedEconomyModel,
  getRecommendedTargetModel,
} from "./tiers";

describe("MODEL_PRICES", () => {
  it("contains valid source URLs, check dates, and non-negative rates for every model", () => {
    expect(MODEL_PRICES.length).toBeGreaterThanOrEqual(8);
    const ids = new Set<string>();

    for (const model of MODEL_PRICES) {
      expect(ids.has(model.id)).toBe(false);
      ids.add(model.id);
      expect(model.inputPer1M).toBeGreaterThan(0);
      expect(model.outputPer1M).toBeGreaterThan(0);
      expect(model.cacheReadPer1M).toBeGreaterThanOrEqual(0);
      expect(model.cacheWritePer1M).toBeGreaterThanOrEqual(model.inputPer1M);
      expect(model.batchDiscountRate).toBeGreaterThan(0);
      expect(model.batchDiscountRate).toBeLessThanOrEqual(1);
      expect(model.sourceUrl).toMatch(/^https:\/\//);
      expect(model.checkedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("recommends same-provider step-down and economy models", () => {
    const opus = getModelById("claude-opus-5-5");
    expect(opus).toBeDefined();

    const target = getRecommendedTargetModel("claude-opus-5-5");
    expect(target.id).toBe("claude-sonnet-5-5");

    const economy = getRecommendedEconomyModel("claude-sonnet-5-5");
    expect(economy.id).toBe("claude-haiku-5-5");

    expect(getRecommendedTargetModel("gpt-4o").id).toBe("gpt-4.1");
    expect(getRecommendedEconomyModel("gpt-4.1").id).toBe("gpt-4.1-nano");
  });
});
