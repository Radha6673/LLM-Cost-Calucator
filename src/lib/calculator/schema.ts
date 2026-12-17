import { z } from "zod";
import { getModelById } from "@/lib/pricing/models";
import type { MeterlineCommitmentTier } from "@/lib/pricing/tiers";

export const METERLINE_TIER_IDS = [
  "none",
  "committed_1y",
  "committed_2y",
  "enterprise",
] as const satisfies readonly MeterlineCommitmentTier[];

const optionalModelIdSchema = z
  .string()
  .trim()
  .min(1)
  .refine((id) => Boolean(getModelById(id)), {
    message: "Selected model is not in the supported price table.",
  })
  .optional();

export const workloadInputSchema = z.object({
  workloadName: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((val) => (val && val.length > 0 ? val : "Untitled Workload")),
  currentModelId: z
    .string()
    .trim()
    .min(1)
    .refine((id) => Boolean(getModelById(id)), {
      message: "Current model is not in the supported price table.",
    }),
  targetModelId: optionalModelIdSchema,
  economyModelId: optionalModelIdSchema,
  monthlyRequests: z.coerce.number().int().min(1).max(1_000_000_000),
  avgInputTokensPerRequest: z.coerce.number().int().min(1).max(2_000_000),
  avgOutputTokensPerRequest: z.coerce.number().int().min(0).max(2_000_000),
  routedToEconomyPercent: z.coerce.number().finite().min(0).max(100).default(0),
  cacheableInputPercent: z.coerce.number().finite().min(0).max(100).default(0),
  cacheHitRatePercent: z.coerce.number().finite().min(0).max(100).default(0),
  batchEligiblePercent: z.coerce.number().finite().min(0).max(100).default(0),
  meterlinePlan: z.enum(METERLINE_TIER_IDS).default("none"),
});

export type WorkloadInput = z.input<typeof workloadInputSchema>;
export type ParsedWorkloadInput = z.output<typeof workloadInputSchema>;
