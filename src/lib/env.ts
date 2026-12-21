import { z } from "zod";

export const MAX_LLM_DAILY_CAP_USD = 5;

export type IntakeProvider = "gemini" | "anthropic";

const serverEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  RESEND_API_KEY: z.string().min(1).optional(),
  EMAIL_FROM: z.string().min(1).optional(),
  GEMINI_API_KEY: z.string().min(1).optional(),
  ANTHROPIC_API_KEY: z.string().min(1).optional(),
  LLM_DAILY_CAP_USD: z.coerce
    .number()
    .finite()
    .min(0)
    .max(MAX_LLM_DAILY_CAP_USD)
    .default(MAX_LLM_DAILY_CAP_USD),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

function normalizeEmptyToUndefined(value: string | undefined): string | undefined {
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function extractRawEnvInput(rawEnv: Record<string, string | undefined>) {
  return {
    NEXT_PUBLIC_APP_URL: normalizeEmptyToUndefined(rawEnv.NEXT_PUBLIC_APP_URL),
    SUPABASE_URL: normalizeEmptyToUndefined(rawEnv.SUPABASE_URL),
    SUPABASE_SERVICE_ROLE_KEY: normalizeEmptyToUndefined(rawEnv.SUPABASE_SERVICE_ROLE_KEY),
    RESEND_API_KEY: normalizeEmptyToUndefined(rawEnv.RESEND_API_KEY),
    EMAIL_FROM: normalizeEmptyToUndefined(rawEnv.EMAIL_FROM),
    GEMINI_API_KEY: normalizeEmptyToUndefined(rawEnv.GEMINI_API_KEY),
    ANTHROPIC_API_KEY: normalizeEmptyToUndefined(rawEnv.ANTHROPIC_API_KEY),
    LLM_DAILY_CAP_USD: normalizeEmptyToUndefined(rawEnv.LLM_DAILY_CAP_USD),
  };
}

export function parseServerEnv(rawEnv: Record<string, string | undefined> = process.env): ServerEnv {
  return serverEnvSchema.parse(extractRawEnvInput(rawEnv));
}

export function getPublicAppUrl(): string {
  const env = parseServerEnv();
  return env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
}

export function getSupabaseEnv(): { url: string; serviceRoleKey: string } {
  const env = parseServerEnv();
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error(
      "Missing Supabase configuration: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required."
    );
  }
  return {
    url: env.SUPABASE_URL,
    serviceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY,
  };
}

export function getActiveIntakeProvider(
  rawEnv: Record<string, string | undefined> = process.env
): IntakeProvider | null {
  const parsed = serverEnvSchema.safeParse(extractRawEnvInput(rawEnv));
  if (!parsed.success || parsed.data.LLM_DAILY_CAP_USD <= 0) {
    return null;
  }
  if (parsed.data.GEMINI_API_KEY) {
    return "gemini";
  }
  if (parsed.data.ANTHROPIC_API_KEY) {
    return "anthropic";
  }
  return null;
}

export function isAiIntakeConfigured(rawEnv: Record<string, string | undefined> = process.env): boolean {
  return getActiveIntakeProvider(rawEnv) !== null;
}
