import { NextResponse } from "next/server";
import { z } from "zod";
import { calculateWorkloadCost } from "@/lib/calculator/engine";
import { workloadInputSchema } from "@/lib/calculator/schema";
import { createReport } from "@/lib/reports/repository";

export const dynamic = "force-dynamic";

const createReportRequestSchema = z.object({
  input: workloadInputSchema,
  source: z.enum(["manual", "ai_intake"]).default("manual"),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = createReportRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid workload parameters.",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  try {
    const calculationResult = calculateWorkloadCost(parsed.data.input);
    const report = await createReport({
      workloadInput: parsed.data.input,
      calculationResult,
      source: parsed.data.source,
    });

    return NextResponse.json(
      {
        slug: report.slug,
        reportUrl: `/report/${report.slug}`,
        calculationResult: report.calculationResult,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Failed to create report:", err);
    return NextResponse.json(
      {
        error:
          "Could not save your cost report. Please verify Supabase configuration and try again.",
      },
      { status: 500 }
    );
  }
}
