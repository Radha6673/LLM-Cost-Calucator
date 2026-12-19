import { describe, expect, it } from "vitest";
import { calculateWorkloadCost } from "@/lib/calculator/engine";
import { workloadInputSchema } from "@/lib/calculator/schema";
import { buildReportMetadata } from "./metadata";
import type { PublicReportRecord } from "./repository";

describe("buildReportMetadata", () => {
  const input = workloadInputSchema.parse({
    workloadName: "Support Triage",
    currentModelId: "claude-opus-5-5",
    monthlyRequests: 100_000,
    avgInputTokensPerRequest: 1_000,
    avgOutputTokensPerRequest: 250,
    cacheableInputPercent: 50,
    cacheHitRatePercent: 80,
    meterlinePlan: "committed_1y",
  });

  const report: PublicReportRecord = {
    id: "uuid-meta-1",
    slug: "metaSlug01",
    workloadInput: input,
    calculationResult: calculateWorkloadCost(input),
    source: "manual",
    createdAt: "2026-12-19T00:00:00.000Z",
  };

  it("builds canonical, Open Graph, and Twitter metadata using NEXT_PUBLIC_APP_URL", () => {
    const meta = buildReportMetadata(report, "https://tokentrim.vercel.app/");

    expect(meta.alternates?.canonical).toBe(
      "https://tokentrim.vercel.app/report/metaSlug01"
    );
    expect(meta.title).toContain("Support Triage");
    expect(meta.openGraph?.url).toBe("https://tokentrim.vercel.app/report/metaSlug01");
    expect(meta.openGraph?.images).toEqual([
      {
        url: "https://tokentrim.vercel.app/report/metaSlug01/opengraph-image",
        width: 1200,
        height: 630,
        alt: "Support Triage LLM cost savings breakdown",
      },
    ]);
    expect(meta.twitter?.images).toEqual([
      "https://tokentrim.vercel.app/report/metaSlug01/opengraph-image",
    ]);
  });

  it("returns noindex metadata when report is null", () => {
    const meta = buildReportMetadata(null, "https://tokentrim.vercel.app");
    expect(meta.title).toBe("Report not found");
    expect(meta.robots).toEqual({ index: false, follow: false });
  });
});
