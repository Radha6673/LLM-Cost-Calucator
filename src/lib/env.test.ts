import { describe, expect, it } from "vitest";
import {
  MAX_LLM_DAILY_CAP_USD,
  getActiveIntakeProvider,
  getSupabaseEnv,
  isAiIntakeConfigured,
  isEmailConfigured,
  parseServerEnv,
} from "./env";

describe("parseServerEnv", () => {
  it("applies defaults when optional vars are omitted", () => {
    const env = parseServerEnv({});
    expect(env.NEXT_PUBLIC_APP_URL).toBe("http://localhost:3000");
    expect(env.LLM_DAILY_CAP_USD).toBe(MAX_LLM_DAILY_CAP_USD);
    expect(env.GEMINI_API_KEY).toBeUndefined();
    expect(env.ANTHROPIC_API_KEY).toBeUndefined();
  });

  it("treats blank env strings as undefined", () => {
    const env = parseServerEnv({
      GEMINI_API_KEY: "  ",
      ANTHROPIC_API_KEY: "   ",
      LLM_DAILY_CAP_USD: "",
    });
    expect(env.GEMINI_API_KEY).toBeUndefined();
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

  it("selects active intake provider and fails closed when missing or cap is invalid/zero", () => {
    expect(isAiIntakeConfigured({})).toBe(false);
    expect(getActiveIntakeProvider({})).toBeNull();
    expect(isAiIntakeConfigured({ GEMINI_API_KEY: "AIza-test", LLM_DAILY_CAP_USD: "0" })).toBe(
      false
    );
    expect(
      isAiIntakeConfigured({ ANTHROPIC_API_KEY: "sk-ant-test", LLM_DAILY_CAP_USD: "10" })
    ).toBe(false);
    expect(getActiveIntakeProvider({ GEMINI_API_KEY: "AIza-test", LLM_DAILY_CAP_USD: "5" })).toBe(
      "gemini"
    );
    expect(
      getActiveIntakeProvider({ ANTHROPIC_API_KEY: "sk-ant-test", LLM_DAILY_CAP_USD: "5" })
    ).toBe("anthropic");
    expect(
      getActiveIntakeProvider({
        GEMINI_API_KEY: "AIza-test",
        ANTHROPIC_API_KEY: "sk-ant-test",
        LLM_DAILY_CAP_USD: "5",
      })
    ).toBe("gemini");
  });

  it("keeps Supabase and email env helpers working even when LLM_DAILY_CAP_USD is invalid", () => {
    const brokenAiEnv = {
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "service-role",
      RESEND_API_KEY: "re_test",
      EMAIL_FROM: "reports@example.com",
      GEMINI_API_KEY: "AIza-test",
      LLM_DAILY_CAP_USD: "$5",
    };

    expect(isAiIntakeConfigured(brokenAiEnv)).toBe(false);
    expect(getSupabaseEnv(brokenAiEnv)).toEqual({
      url: "https://example.supabase.co",
      serviceRoleKey: "service-role",
    });
    expect(isEmailConfigured(brokenAiEnv)).toBe(true);
  });
});
