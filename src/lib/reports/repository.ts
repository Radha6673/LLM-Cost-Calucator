import crypto from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CalculationResult } from "@/lib/calculator/engine";
import type { ParsedWorkloadInput } from "@/lib/calculator/schema";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export type ReportSource = "manual" | "ai_intake";

export interface PublicReportRecord {
  id: string;
  slug: string;
  workloadInput: ParsedWorkloadInput;
  calculationResult: CalculationResult;
  source: ReportSource;
  createdAt: string;
}

interface ReportRow {
  id: string;
  slug: string;
  workload_input: ParsedWorkloadInput;
  calculation_result: CalculationResult;
  source: ReportSource;
  created_at: string;
}

export interface ReportRepoDeps {
  getSupabase?: () => SupabaseClient;
}

export function generateReportSlug(): string {
  // 10-char URL-safe slug (e.g. "k9mP2xQ7aB")
  return crypto.randomBytes(8).toString("base64url").slice(0, 10);
}

function mapRowToPublicReport(row: ReportRow): PublicReportRecord {
  return {
    id: row.id,
    slug: row.slug,
    workloadInput: row.workload_input,
    calculationResult: row.calculation_result,
    source: row.source,
    createdAt: row.created_at,
  };
}

export async function createReport(
  params: {
    workloadInput: ParsedWorkloadInput;
    calculationResult: CalculationResult;
    source: ReportSource;
  },
  deps: ReportRepoDeps = {}
): Promise<PublicReportRecord> {
  const supabase = (deps.getSupabase ?? getSupabaseAdmin)();
  const slug = generateReportSlug();

  const { data, error } = await supabase
    .from("reports")
    .insert({
      slug,
      workload_input: params.workloadInput,
      calculation_result: params.calculationResult,
      source: params.source,
    })
    .select("id, slug, workload_input, calculation_result, source, created_at")
    .single<ReportRow>();

  if (error || !data) {
    throw new Error(`Failed to persist report: ${error?.message ?? "unknown error"}`);
  }

  return mapRowToPublicReport(data);
}

export async function getPublicReportBySlug(
  slug: string,
  deps: ReportRepoDeps = {}
): Promise<PublicReportRecord | null> {
  const cleanSlug = slug.trim();
  if (!/^[A-Za-z0-9_-]{6,32}$/.test(cleanSlug)) {
    return null;
  }

  const supabase = (deps.getSupabase ?? getSupabaseAdmin)();
  const { data, error } = await supabase
    .from("reports")
    .select("id, slug, workload_input, calculation_result, source, created_at")
    .eq("slug", cleanSlug)
    .maybeSingle<ReportRow>();

  if (error) {
    throw new Error(`Failed to fetch report: ${error.message}`);
  }

  return data ? mapRowToPublicReport(data) : null;
}

export async function markReportEmailSent(
  slug: string,
  emailRecipient: string,
  deps: ReportRepoDeps = {}
): Promise<void> {
  const supabase = (deps.getSupabase ?? getSupabaseAdmin)();
  const { error } = await supabase
    .from("reports")
    .update({
      email_recipient: emailRecipient,
      email_sent_at: new Date().toISOString(),
    })
    .eq("slug", slug);

  if (error) {
    console.error("Failed to record report email delivery:", error.message);
  }
}
