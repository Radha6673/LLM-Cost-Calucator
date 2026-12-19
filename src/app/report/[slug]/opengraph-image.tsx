import { ImageResponse } from "next/og";
import { formatPercent, formatUsd } from "@/lib/format";
import { getPublicReportBySlug } from "@/lib/reports/repository";

export const alt = "TokenTrim LLM Cost Savings Report";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const SHORT_LEVER_LABELS: Record<string, string> = {
  model_choice: "1. Model & Routing",
  prompt_caching: "2. Prompt Caching",
  batch_pricing: "3. Batch Pricing",
  meterline_discount: "4. Meterline",
};

export default async function ReportOpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  let report = null;
  try {
    report = await getPublicReportBySlug(slug);
  } catch {
    report = null;
  }

  if (!report) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            backgroundColor: "#0f172a",
            color: "#f8fafc",
            padding: "64px",
            fontFamily: "sans-serif",
          }}
        >
          <div style={{ fontSize: "24px", color: "#94a3b8", marginBottom: "16px" }}>
            TokenTrim by Meterline
          </div>
          <div style={{ fontSize: "48px", fontWeight: 700 }}>
            LLM API Cost &amp; Savings Report
          </div>
        </div>
      ),
      { ...size }
    );
  }

  const result = report.calculationResult;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#0f172a",
          color: "#f8fafc",
          padding: "52px 60px",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top bar */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              style={{
                width: "14px",
                height: "14px",
                borderRadius: "9999px",
                backgroundColor: "#10b981",
              }}
            />
            <span style={{ fontSize: "22px", fontWeight: 600, color: "#cbd5e1" }}>
              TokenTrim by Meterline
            </span>
          </div>
          <span style={{ fontSize: "18px", color: "#94a3b8" }}>
            Prices checked {result.pricingCheckedAt}
          </span>
        </div>

        {/* Workload title */}
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <div
            style={{
              fontSize: "46px",
              fontWeight: 700,
              lineHeight: 1.15,
              color: "#ffffff",
            }}
          >
            {result.workloadName.length > 48
              ? `${result.workloadName.slice(0, 45)}...`
              : result.workloadName}
          </div>
          <div style={{ fontSize: "22px", color: "#94a3b8" }}>
            {result.resolvedModels.currentModelName} &rarr;{" "}
            {result.resolvedModels.targetModelName}
          </div>
        </div>

        {/* 3 KPI boxes */}
        <div style={{ display: "flex", gap: "20px" }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              backgroundColor: "#1e293b",
              border: "1px solid #334155",
              borderRadius: "16px",
              padding: "22px 24px",
            }}
          >
            <span style={{ fontSize: "16px", color: "#94a3b8", textTransform: "uppercase" }}>
              Current Spend
            </span>
            <span style={{ fontSize: "40px", fontWeight: 700, marginTop: "8px" }}>
              {formatUsd(result.baselineMonthlyUsd, { compact: true })}/mo
            </span>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              backgroundColor: "#1e293b",
              border: "1px solid #334155",
              borderRadius: "16px",
              padding: "22px 24px",
            }}
          >
            <span style={{ fontSize: "16px", color: "#94a3b8", textTransform: "uppercase" }}>
              Optimized Spend
            </span>
            <span style={{ fontSize: "40px", fontWeight: 700, marginTop: "8px" }}>
              {formatUsd(result.finalMonthlyUsd, { compact: true })}/mo
            </span>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              backgroundColor: "#064e3b",
              border: "1px solid #10b981",
              borderRadius: "16px",
              padding: "22px 24px",
            }}
          >
            <span style={{ fontSize: "16px", color: "#a7f3d0", textTransform: "uppercase" }}>
              Total Savings ({formatPercent(result.totalSavingsPercent)})
            </span>
            <span
              style={{
                fontSize: "40px",
                fontWeight: 700,
                color: "#34d399",
                marginTop: "8px",
              }}
            >
              {formatUsd(result.totalMonthlySavingsUsd, { compact: true })}/mo
            </span>
          </div>
        </div>

        {/* Lever pills */}
        <div style={{ display: "flex", gap: "14px" }}>
          {result.levers.map((lever) => (
            <div
              key={lever.id}
              style={{
                display: "flex",
                flexDirection: "column",
                flex: 1,
                backgroundColor: "#1e293b",
                borderRadius: "12px",
                padding: "14px 16px",
              }}
            >
              <span style={{ fontSize: "15px", color: "#94a3b8" }}>
                {SHORT_LEVER_LABELS[lever.id] ?? lever.label}
              </span>
              <span
                style={{
                  fontSize: "22px",
                  fontWeight: 700,
                  color: "#34d399",
                  marginTop: "4px",
                }}
              >
                -{formatUsd(lever.savingsUsd, { compact: true })}
              </span>
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size }
  );
}
