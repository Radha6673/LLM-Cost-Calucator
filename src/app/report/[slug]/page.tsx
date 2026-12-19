import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ReportActions } from "@/components/ReportActions";
import { getPublicAppUrl, parseServerEnv } from "@/lib/env";
import { formatPercent, formatTokens, formatUsd } from "@/lib/format";
import { buildReportMetadata } from "@/lib/reports/metadata";
import { getCachedPublicReport } from "./get-report";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const report = await getCachedPublicReport(slug);
    return buildReportMetadata(report, getPublicAppUrl());
  } catch {
    return buildReportMetadata(null, getPublicAppUrl());
  }
}

export default async function ReportPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const report = await getCachedPublicReport(slug);

  if (!report) {
    notFound();
  }

  const result = report.calculationResult;
  const env = parseServerEnv();
  const emailConfigured = Boolean(env.RESEND_API_KEY && env.EMAIL_FROM);
  const createdDate = new Date(report.createdAt).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-4xl space-y-8 px-4 py-12 sm:px-6">
        {/* Header */}
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
              <Link href="/" className="text-slate-700 hover:underline">
                TokenTrim
              </Link>
              <span>/</span>
              <span>Report</span>
              <span className="rounded-full bg-slate-200/70 px-2 py-0.5 text-[11px] text-slate-700">
                {report.source === "ai_intake" ? "AI intake + reviewed" : "Manual input"}
              </span>
              <span>&middot; {createdDate}</span>
            </div>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
              {result.workloadName}
            </h1>
          </div>

          <Link
            href="/"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition hover:border-slate-900"
          >
            New estimate
          </Link>
        </header>

        {/* Summary KPI Cards */}
        <section className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Current baseline
            </p>
            <p className="mt-2 text-3xl font-bold text-slate-900">
              {formatUsd(result.baselineMonthlyUsd)}
              <span className="text-sm font-normal text-slate-500">/mo</span>
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {formatUsd(result.baselineAnnualUsd, { compact: true })}/year on{" "}
              {result.resolvedModels.currentModelName}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Optimized spend
            </p>
            <p className="mt-2 text-3xl font-bold text-slate-900">
              {formatUsd(result.finalMonthlyUsd)}
              <span className="text-sm font-normal text-slate-500">/mo</span>
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {formatUsd(result.finalAnnualUsd, { compact: true })}/year after all 4 levers
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
              Total savings
            </p>
            <p className="mt-2 text-3xl font-bold text-emerald-700">
              {formatUsd(result.totalMonthlySavingsUsd)}
              <span className="text-sm font-normal text-emerald-700">/mo</span>
            </p>
            <p className="mt-1 text-xs font-medium text-emerald-800">
              {formatPercent(result.totalSavingsPercent)} reduction &middot;{" "}
              {formatUsd(result.totalAnnualSavingsUsd, { compact: true })}/year
            </p>
          </div>
        </section>

        {/* Fixed-Order Lever Breakdown */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Savings by lever</h2>
              <p className="mt-1 text-sm text-slate-600">
                Each lever is applied sequentially to the spend remaining after the previous step so
                savings are never double-counted.
              </p>
            </div>
            <span className="text-xs text-slate-500">
              Pricing checked {result.pricingCheckedAt}
            </span>
          </div>

          <div className="mt-6 space-y-4">
            {result.levers.map((lever) => {
              const remainingPct =
                result.baselineMonthlyUsd > 0
                  ? Math.max(0, Math.min(100, (lever.costAfterUsd / result.baselineMonthlyUsd) * 100))
                  : 0;

              return (
                <div
                  key={lever.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
                          {lever.order}
                        </span>
                        <h3 className="text-sm font-semibold text-slate-900">{lever.label}</h3>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-600">{lever.detail}</p>
                    </div>

                    <div className="text-right">
                      <div className="text-base font-bold text-emerald-700">
                        {lever.savingsUsd >= 0 ? "-" : "+"}
                        {formatUsd(Math.abs(lever.savingsUsd))}/mo
                      </div>
                      <div className="text-xs text-slate-500">
                        {formatUsd(lever.costAfterUsd)}/mo remaining (
                        {formatPercent(lever.savingsPercentOfBaseline)} of baseline)
                      </div>
                    </div>
                  </div>

                  {/* Remaining Spend Bar */}
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-slate-900 transition-all"
                      style={{ width: `${remainingPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Workload Parameters Summary */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">Workload parameters used</h2>
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-slate-500">Monthly requests</dt>
              <dd className="mt-0.5 font-medium text-slate-900">
                {report.workloadInput.monthlyRequests.toLocaleString("en-US")}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Tokens per request (in / out)</dt>
              <dd className="mt-0.5 font-medium text-slate-900">
                {report.workloadInput.avgInputTokensPerRequest.toLocaleString("en-US")} /{" "}
                {report.workloadInput.avgOutputTokensPerRequest.toLocaleString("en-US")}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Total monthly tokens (in / out)</dt>
              <dd className="mt-0.5 font-medium text-slate-900">
                {formatTokens(result.totalMonthlyInputTokens)} /{" "}
                {formatTokens(result.totalMonthlyOutputTokens)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Primary target model</dt>
              <dd className="mt-0.5 font-medium text-slate-900">
                {result.resolvedModels.targetModelName}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Economy routing</dt>
              <dd className="mt-0.5 font-medium text-slate-900">
                {result.resolvedModels.routedToEconomyPercent > 0
                  ? `${result.resolvedModels.routedToEconomyPercent}% → ${result.resolvedModels.economyModelName}`
                  : "Disabled (0%)"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Committed capacity</dt>
              <dd className="mt-0.5 font-medium text-slate-900">
                {result.resolvedModels.meterlinePlanLabel}
              </dd>
            </div>
          </dl>
        </section>

        {/* Share & Email After Results */}
        <ReportActions slug={report.slug} emailConfigured={emailConfigured} />
      </div>
    </main>
  );
}
