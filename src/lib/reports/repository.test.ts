import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { calculateWorkloadCost } from "@/lib/calculator/engine";
import { workloadInputSchema } from "@/lib/calculator/schema";
import {
  createReport,
  generateReportSlug,
  getPublicReportBySlug,
} from "./repository";

describe("report repository", () => {
  const workloadInput = workloadInputSchema.parse({
    workloadName: "Test Workload",
    currentModelId: "gpt-4o",
    monthlyRequests: 10_000,
    avgInputTokensPerRequest: 1_000,
    avgOutputTokensPerRequest: 250,
  });
  const calculationResult = calculateWorkloadCost(workloadInput);

  it("generates URL-safe slugs", () => {
    const slug = generateReportSlug();
    expect(slug).toMatch(/^[A-Za-z0-9_-]{10}$/);
  });

  it("persists a report and maps returned row", async () => {
    const fakeRow = {
      id: "uuid-1",
      slug: "abc1234567",
      workload_input: workloadInput,
      calculation_result: calculationResult,
      source: "manual",
      created_at: "2026-12-19T00:00:00.000Z",
    };

    const single = vi.fn().mockResolvedValue({ data: fakeRow, error: null });
    const select = vi.fn().mockReturnValue({ single });
    const insert = vi.fn().mockReturnValue({ select });
    const from = vi.fn().mockReturnValue({ insert });
    const mockSupabase = { from } as unknown as SupabaseClient;

    const created = await createReport(
      { workloadInput, calculationResult, source: "manual" },
      { getSupabase: () => mockSupabase }
    );

    expect(from).toHaveBeenCalledWith("reports");
    expect(created.slug).toBe("abc1234567");
    expect(created.calculationResult.workloadName).toBe("Test Workload");
  });

  it("rejects malformed slugs without querying Supabase", async () => {
    const from = vi.fn();
    const mockSupabase = { from } as unknown as SupabaseClient;

    const res = await getPublicReportBySlug("bad slug !!", {
      getSupabase: () => mockSupabase,
    });
    expect(res).toBeNull();
    expect(from).not.toHaveBeenCalled();
  });

  it("fetches public report by valid slug", async () => {
    const fakeRow = {
      id: "uuid-2",
      slug: "validSlug99",
      workload_input: workloadInput,
      calculation_result: calculationResult,
      source: "ai_intake",
      created_at: "2026-12-19T00:00:00.000Z",
    };

    const maybeSingle = vi.fn().mockResolvedValue({ data: fakeRow, error: null });
    const eq = vi.fn().mockReturnValue({ maybeSingle });
    const select = vi.fn().mockReturnValue({ eq });
    const from = vi.fn().mockReturnValue({ select });
    const mockSupabase = { from } as unknown as SupabaseClient;

    const fetched = await getPublicReportBySlug("validSlug99", {
      getSupabase: () => mockSupabase,
    });

    expect(fetched).not.toBeNull();
    expect(fetched?.source).toBe("ai_intake");
    expect(select).toHaveBeenCalledWith(
      "id, slug, workload_input, calculation_result, source, created_at"
    );
  });
});
