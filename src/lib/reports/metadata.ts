import type { Metadata } from "next";
import { formatPercent, formatUsd } from "@/lib/format";
import type { PublicReportRecord } from "./repository";

export function buildReportMetadata(
  report: PublicReportRecord | null,
  appUrl: string
): Metadata {
  const baseUrl = appUrl.replace(/\/+$/, "");

  if (!report) {
    return {
      title: "Report not found",
      description: "This TokenTrim cost breakdown could not be found.",
      robots: { index: false, follow: false },
    };
  }

  const result = report.calculationResult;
  const reportUrl = `${baseUrl}/report/${report.slug}`;
  const ogImageUrl = `${reportUrl}/opengraph-image`;
  const title = `${result.workloadName} — Save ${formatUsd(result.totalMonthlySavingsUsd)}/mo`;
  const description = `Spend drops from ${formatUsd(result.baselineMonthlyUsd)}/mo to ${formatUsd(result.finalMonthlyUsd)}/mo (${formatPercent(result.totalSavingsPercent)} savings) across model choice, caching, batch, and Meterline.`;

  return {
    title,
    description,
    alternates: {
      canonical: reportUrl,
    },
    openGraph: {
      type: "article",
      url: reportUrl,
      siteName: "TokenTrim by Meterline",
      title,
      description,
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: `${result.workloadName} LLM cost savings breakdown`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImageUrl],
    },
  };
}
