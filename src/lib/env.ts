import { z } from "zod";

export const MAX_LLM_DAILY_CAP_USD = 5;

export type IntakeProvider = "gemini" | "anthropic";

const publicUrlSchema = z.string().url().default("http://localhost:3000");

const supabaseEnvSchema = z.object({
  SUPABASE_URL: z.string().url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
});

const emailEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: publicUrlSchema,
  RESEND_API_KEY: z.string().min(1).optional(),
  EMAIL_FROM: z.string().min(1).optional(),
});

const aiCapSchema = z.coerce
  .number()
  .finite()
  .min(0)
  .max(MAX_LLM_DAILY_CAP_USD)
  .default(MAX_LLM_DAILY_CAP_USD);

const serverEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: publicUrlSchema,
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  RESEND_API_KEY: z.string().min(1).optional(),
  EMAIL_FROM: z.string().min(1).optional(),
  GEMINI_API_KEY: z.string().min(1).optional(),
  ANTHROPIC_API_KEY: z.string().min(1).optional(),
  LLM_DAILY_CAP_USD: aiCapSchema,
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

export function getPublicAppUrl(
  rawEnv: Record<string, string | undefined> = process.env
): string {
  const url = publicUrlSchema.parse(normalizeEmptyToUndefined(rawEnv.NEXT_PUBLIC_APP_URL));
  return url.replace(/\/+$/, "");
}

export function getSupabaseEnv(
  rawEnv: Record<string, string | undefined> = process.env
): { url: string; serviceRoleKey: string } {
  const parsed = supabaseEnvSchema.safeParse({
    SUPABASE_URL: normalizeEmptyToUndefined(rawEnv.SUPABASE_URL),
    SUPABASE_SERVICE_ROLE_KEY: normalizeEmptyToUndefined(rawEnv.SUPABASE_SERVICE_ROLE_KEY),
  });
  if (!parsed.success) {
    throw new Error(
      "Missing or invalid Supabase configuration: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required."
    );
  }
  return {
    url: parsed.data.SUPABASE_URL,
    serviceRoleKey: parsed.data.SUPABASE_SERVICE_ROLE_KEY,
  };
}

export function getEmailEnv(rawEnv: Record<string, string | undefined> = process.env): {
  appUrl: string;
  resendApiKey?: string;
  emailFrom?: string;
} {
  const parsed = emailEnvSchema.parse({
    NEXT_PUBLIC_APP_URL: normalizeEmptyToUndefined(rawEnv.NEXT_PUBLIC_APP_URL),
    RESEND_API_KEY: normalizeEmptyToUndefined(rawEnv.RESEND_API_KEY),
    EMAIL_FROM: normalizeEmptyToUndefined(rawEnv.EMAIL_FROM),
  });
  return {
    appUrl: parsed.NEXT_PUBLIC_APP_URL.replace(/\/+$/, ""),
    resendApiKey: parsed.RESEND_API_KEY,
    emailFrom: parsed.EMAIL_FROM,
  };
}

export function isEmailConfigured(
  rawEnv: Record<string, string | undefined> = process.env
): boolean {
  const parsed = emailEnvSchema.safeParse({
    NEXT_PUBLIC_APP_URL: normalizeEmptyToUndefined(rawEnv.NEXT_PUBLIC_APP_URL),
    RESEND_API_KEY: normalizeEmptyToUndefined(rawEnv.RESEND_API_KEY),
    EMAIL_FROM: normalizeEmptyToUndefined(rawEnv.EMAIL_FROM),
  });
  return Boolean(parsed.success && parsed.data.RESEND_API_KEY && parsed.data.EMAIL_FROM);
}

export function getActiveIntakeProvider(
  rawEnv: Record<string, string | undefined> = process.env
): IntakeProvider | null {
  const capResult = aiCapSchema.safeParse(normalizeEmptyToUndefined(rawEnv.LLM_DAILY_CAP_USD));
  if (!capResult.success || capResult.data <= 0) {
    return null;
  }
  if (normalizeEmptyToUndefined(rawEnv.GEMINI_API_KEY)) {
    return "gemini";
  }
  if (normalizeEmptyToUndefined(rawEnv.ANTHROPIC_API_KEY)) {
    return "anthropic";
  }
  return null;
}

export function isAiIntakeConfigured(rawEnv: Record<string, string | undefined> = process.env): boolean {
  return getActiveIntakeProvider(rawEnv) !== null;
}
