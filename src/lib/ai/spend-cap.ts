import type { SupabaseClient } from "@supabase/supabase-js";
import { isAiIntakeConfigured, parseServerEnv } from "@/lib/env";
import { requireModelById } from "@/lib/pricing/models";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export type IntakeUnavailableReason =
  | "not_configured"
  | "daily_cap_reached"
  | "spend_check_failed";

export interface IntakeAvailability {
  available: boolean;
  reason?: IntakeUnavailableReason;
  dailyCapUsd: number;
  spentTodayUsd: number | null;
  remainingUsd: number | null;
}

export interface UsageRecordInput {
  model: string;
  inputTokens: number;
  outputTokens: number;
}

export interface SpendCheckDeps {
  rawEnv?: Record<string, string | undefined>;
  getSupabase?: () => SupabaseClient;
}

export function computeLlmCallCostUsd(
  modelId: string,
  inputTokens: number,
  outputTokens: number
): number {
  const model = requireModelById(modelId);
  const safeInput = Math.max(0, inputTokens);
  const safeOutput = Math.max(0, outputTokens);
  return (
    (safeInput / 1_000_000) * model.inputPer1M +
    (safeOutput / 1_000_000) * model.outputPer1M
  );
}

/**
 * Checks whether plain-English AI intake is available.
 * Fails closed: if API config is missing, the spend check errors, or daily spend
 * meets/exceeds LLM_DAILY_CAP_USD, AI intake switches off and manual form remains active.
 */
export async function checkAiIntakeAvailability(
  deps: SpendCheckDeps = {}
): Promise<IntakeAvailability> {
  const rawEnv = deps.rawEnv ?? process.env;

  if (!isAiIntakeConfigured(rawEnv)) {
    let dailyCapUsd = 0;
    try {
      dailyCapUsd = parseServerEnv(rawEnv).LLM_DAILY_CAP_USD;
    } catch {
      dailyCapUsd = 0;
    }
    return {
      available: false,
      reason: "not_configured",
      dailyCapUsd,
      spentTodayUsd: null,
      remainingUsd: null,
    };
  }

  let dailyCapUsd: number;
  try {
    dailyCapUsd = parseServerEnv(rawEnv).LLM_DAILY_CAP_USD;
  } catch {
    return {
      available: false,
      reason: "spend_check_failed",
      dailyCapUsd: 0,
      spentTodayUsd: null,
      remainingUsd: null,
    };
  }

  try {
    const supabase = (deps.getSupabase ?? getSupabaseAdmin)();
    const { data, error } = await supabase.rpc("get_daily_llm_spend_usd");

    if (error) {
      return {
        available: false,
        reason: "spend_check_failed",
        dailyCapUsd,
        spentTodayUsd: null,
        remainingUsd: null,
      };
    }

    const spentTodayUsd = typeof data === "number" ? data : Number(data);
    if (!Number.isFinite(spentTodayUsd) || spentTodayUsd < 0) {
      return {
        available: false,
        reason: "spend_check_failed",
        dailyCapUsd,
        spentTodayUsd: null,
        remainingUsd: null,
      };
    }

    const remainingUsd = Math.max(0, dailyCapUsd - spentTodayUsd);
    if (spentTodayUsd >= dailyCapUsd) {
      return {
        available: false,
        reason: "daily_cap_reached",
        dailyCapUsd,
        spentTodayUsd,
        remainingUsd: 0,
      };
    }

    return {
      available: true,
      dailyCapUsd,
      spentTodayUsd,
      remainingUsd,
    };
  } catch {
    return {
      available: false,
      reason: "spend_check_failed",
      dailyCapUsd,
      spentTodayUsd: null,
      remainingUsd: null,
    };
  }
}

/**
 * Persists an Anthropic intake call's token counts and computed USD cost to Supabase.
 */
export async function recordAiIntakeUsage(
  usage: UsageRecordInput,
  deps: Pick<SpendCheckDeps, "getSupabase"> = {}
): Promise<{ costUsd: number; recorded: boolean }> {
  const costUsd = computeLlmCallCostUsd(
    usage.model,
    usage.inputTokens,
    usage.outputTokens
  );

  try {
    const supabase = (deps.getSupabase ?? getSupabaseAdmin)();
    const { error } = await supabase.from("llm_intake_usage").insert({
      model: usage.model,
      input_tokens: Math.max(0, Math.round(usage.inputTokens)),
      output_tokens: Math.max(0, Math.round(usage.outputTokens)),
      cost_usd: Number(costUsd.toFixed(6)),
    });

    if (error) {
      console.error("Failed to insert llm_intake_usage row:", error.message);
      return { costUsd, recorded: false };
    }

    return { costUsd, recorded: true };
  } catch (err) {
    console.error("Error recording llm_intake_usage:", err);
    return { costUsd, recorded: false };
  }
}
