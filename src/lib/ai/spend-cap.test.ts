import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import {
  checkAiIntakeAvailability,
  computeLlmCallCostUsd,
  recordAiIntakeUsage,
} from "./spend-cap";

function mockSupabaseRpc(result: { data?: unknown; error?: { message: string } | null }): SupabaseClient {
  return {
    rpc: vi.fn().mockResolvedValue(result),
  } as unknown as SupabaseClient;
}

describe("computeLlmCallCostUsd", () => {
  it("computes USD cost from the hand-maintained price table", () => {
    // claude-haiku-5-5: $0.10 / 1M input, $0.50 / 1M output
    const cost = computeLlmCallCostUsd("claude-haiku-5-5", 1_000_000, 1_000_000);
    expect(cost).toBeCloseTo(0.6, 6);
  });
});

describe("checkAiIntakeAvailability (fail-closed spend cap)", () => {
  const validEnv = {
    ANTHROPIC_API_KEY: "sk-ant-test",
    LLM_DAILY_CAP_USD: "5",
    SUPABASE_URL: "https://example.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: "service-role-key",
  };

  it("fails closed when ANTHROPIC_API_KEY is missing", async () => {
    const res = await checkAiIntakeAvailability({
      rawEnv: { LLM_DAILY_CAP_USD: "5" },
    });
    expect(res.available).toBe(false);
    expect(res.reason).toBe("not_configured");
  });

  it("fails closed when LLM_DAILY_CAP_USD exceeds 5 or is 0", async () => {
    const overCap = await checkAiIntakeAvailability({
      rawEnv: { ...validEnv, LLM_DAILY_CAP_USD: "6" },
    });
    expect(overCap.available).toBe(false);
    expect(overCap.reason).toBe("not_configured");

    const zeroCap = await checkAiIntakeAvailability({
      rawEnv: { ...validEnv, LLM_DAILY_CAP_USD: "0" },
    });
    expect(zeroCap.available).toBe(false);
    expect(zeroCap.reason).toBe("not_configured");
  });

  it("fails closed when Supabase RPC returns an error", async () => {
    const res = await checkAiIntakeAvailability({
      rawEnv: validEnv,
      getSupabase: () => mockSupabaseRpc({ data: null, error: { message: "db error" } }),
    });
    expect(res.available).toBe(false);
    expect(res.reason).toBe("spend_check_failed");
  });

  it("fails closed when Supabase client throws or returns non-numeric spend", async () => {
    const thrown = await checkAiIntakeAvailability({
      rawEnv: validEnv,
      getSupabase: () => {
        throw new Error("connection refused");
      },
    });
    expect(thrown.available).toBe(false);
    expect(thrown.reason).toBe("spend_check_failed");

    const invalidData = await checkAiIntakeAvailability({
      rawEnv: validEnv,
      getSupabase: () => mockSupabaseRpc({ data: "not-a-number", error: null }),
    });
    expect(invalidData.available).toBe(false);
    expect(invalidData.reason).toBe("spend_check_failed");
  });

  it("blocks intake when daily spend reaches or exceeds cap", async () => {
    const atCap = await checkAiIntakeAvailability({
      rawEnv: validEnv,
      getSupabase: () => mockSupabaseRpc({ data: 5, error: null }),
    });
    expect(atCap.available).toBe(false);
    expect(atCap.reason).toBe("daily_cap_reached");
    expect(atCap.remainingUsd).toBe(0);
  });

  it("allows intake when configured and daily spend is below cap", async () => {
    const ok = await checkAiIntakeAvailability({
      rawEnv: validEnv,
      getSupabase: () => mockSupabaseRpc({ data: 1.25, error: null }),
    });
    expect(ok.available).toBe(true);
    expect(ok.reason).toBeUndefined();
    expect(ok.spentTodayUsd).toBeCloseTo(1.25, 6);
    expect(ok.remainingUsd).toBeCloseTo(3.75, 6);
  });
});

describe("recordAiIntakeUsage", () => {
  it("inserts computed cost and token usage into llm_intake_usage", async () => {
    const insert = vi.fn().mockResolvedValue({ error: null });
    const from = vi.fn().mockReturnValue({ insert });
    const mockClient = { from } as unknown as SupabaseClient;

    const result = await recordAiIntakeUsage(
      {
        model: "claude-haiku-5-5",
        inputTokens: 2000,
        outputTokens: 500,
      },
      { getSupabase: () => mockClient }
    );

    expect(result.recorded).toBe(true);
    expect(result.costUsd).toBeCloseTo(0.00045, 6);
    expect(from).toHaveBeenCalledWith("llm_intake_usage");
    expect(insert).toHaveBeenCalledWith({
      model: "claude-haiku-5-5",
      input_tokens: 2000,
      output_tokens: 500,
      cost_usd: 0.00045,
    });
  });

  it("returns recorded=false when database insert returns an error", async () => {
    const insert = vi.fn().mockResolvedValue({ error: { message: "insert failed" } });
    const from = vi.fn().mockReturnValue({ insert });
    const mockClient = { from } as unknown as SupabaseClient;
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await recordAiIntakeUsage(
      {
        model: "claude-haiku-5-5",
        inputTokens: 1000,
        outputTokens: 200,
      },
      { getSupabase: () => mockClient }
    );

    expect(result.recorded).toBe(false);
    errorSpy.mockRestore();
  });
});
