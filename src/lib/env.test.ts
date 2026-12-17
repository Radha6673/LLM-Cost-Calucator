import { describe, expect, it } from "vitest";
import {
  MAX_LLM_DAILY_CAP_USD,
  isAiIntakeConfigured,
  parseServerEnv,
} from "./env";

describe("parseServerEnv", () => {
  it("applies defaults when optional vars are omitted", () => {
    const env = parseServerEnv({});
    expect(env.NEXT_PUBLIC_APP_URL).toBe("http://localhost:3000");
    expect(env.LLM_DAILY_CAP_USD).toBe(MAX_LLM_DAILY_CAP_USD);
    expect(env.ANTHROPIC_API_KEY).toBeUndefined();
  });

  it("treats blank env strings as undefined", () => {
    const env = parseServerEnv({
      ANTHROPIC_API_KEY: "   ",
      LLM_DAILY_CAP_USD: "",
    });
    expect(env.ANTHROPIC_API_KEY).toBeUndefined();
    expect(env.LLM_DAILY_CAP_USD).toBe(MAX_LLM_DAILY_CAP_USD);
  });

  it("rejects LLM_DAILY_CAP_USD above 5 USD", () => {
    expect(() =>
      parseServerEnv({
        LLM_DAILY_CAP_USD: "5.01",
      })
    ).toThrow();
  });

  it("fails closed on isAiIntakeConfigured when key missing or cap is invalid/zero", () => {
    expect(isAiIntakeConfigured({})).toBe(false);
    expect(isAiIntakeConfigured({ ANTHROPIC_API_KEY: "sk-ant-test", LLM_DAILY_CAP_USD: "0" })).toBe(
      false
    );
    expect(
      isAiIntakeConfigured({ ANTHROPIC_API_KEY: "sk-ant-test", LLM_DAILY_CAP_USD: "10" })
    ).toBe(false);
    expect(isAiIntakeConfigured({ ANTHROPIC_API_KEY: "sk-ant-test", LLM_DAILY_CAP_USD: "5" })).toBe(
      true
    );
  });
});
