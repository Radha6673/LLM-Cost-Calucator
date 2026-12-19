import { Resend } from "resend";
import { getPublicAppUrl, parseServerEnv } from "@/lib/env";
import { formatPercent, formatUsd } from "@/lib/format";
import type { PublicReportRecord } from "@/lib/reports/repository";

export interface EmailClient {
  emails: {
    send: (payload: {
      from: string;
      to: string;
      subject: string;
      html: string;
      text: string;
    }) => Promise<{ data: { id: string } | null; error: { message: string } | null }>;
  };
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function buildReportEmailContent(
  report: PublicReportRecord,
  appUrl: string = getPublicAppUrl()
): { subject: string; html: string; text: string; reportUrl: string } {
  const result = report.calculationResult;
  const reportUrl = `${appUrl}/report/${report.slug}`;
  const subject = `TokenTrim Report: Save ${formatUsd(result.totalMonthlySavingsUsd)}/mo (${formatPercent(result.totalSavingsPercent)}) on ${result.workloadName}`;

  const leverRowsHtml = result.levers
    .map(
      (lever) => `
      <tr>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-weight:600;color:#0f172a;">
          ${lever.order}. ${escapeHtml(lever.label)}
          <div style="font-weight:400;font-size:12px;color:#64748b;margin-top:2px;">${escapeHtml(lever.detail)}</div>
        </td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:right;color:#0f172a;">
          ${formatUsd(lever.costAfterUsd)}
        </td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:600;color:#059669;">
          -${formatUsd(lever.savingsUsd)}
        </td>
      </tr>`
    )
    .join("");

  const html = `
  <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:620px;margin:0 auto;padding:24px;color:#0f172a;">
    <p style="font-size:12px;text-transform:uppercase;letter-spacing:0.08em;color:#64748b;margin:0;">TokenTrim by Meterline</p>
    <h1 style="font-size:22px;margin:8px 0 4px;">${escapeHtml(result.workloadName)}</h1>
    <p style="color:#475569;font-size:14px;margin:0 0 20px;">
      Estimated monthly LLM spend drops from <strong>${formatUsd(result.baselineMonthlyUsd)}</strong> to
      <strong>${formatUsd(result.finalMonthlyUsd)}</strong> — saving
      <strong>${formatUsd(result.totalMonthlySavingsUsd)}/mo</strong> (${formatUsd(result.totalAnnualSavingsUsd)}/yr).
    </p>

    <table style="width:100%;border-collapse:collapse;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;font-size:14px;">
      <thead>
        <tr style="background:#f8fafc;">
          <th style="padding:10px 12px;text-align:left;color:#475569;font-size:12px;">Lever (Fixed Order)</th>
          <th style="padding:10px 12px;text-align:right;color:#475569;font-size:12px;">Remaining / mo</th>
          <th style="padding:10px 12px;text-align:right;color:#475569;font-size:12px;">Savings / mo</th>
        </tr>
      </thead>
      <tbody>
        ${leverRowsHtml}
      </tbody>
    </table>

    <p style="margin:24px 0 16px;">
      <a href="${escapeHtml(reportUrl)}" style="display:inline-block;background:#0f172a;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:6px;font-weight:600;font-size:14px;">
        View Full Public Report
      </a>
    </p>
    <p style="font-size:12px;color:#64748b;margin:0;">
      Pricing checked on ${escapeHtml(result.pricingCheckedAt)}. Link: ${escapeHtml(reportUrl)}
    </p>
  </div>`;

  const leverLinesText = result.levers
    .map(
      (l) =>
        `${l.order}. ${l.label}: saves ${formatUsd(l.savingsUsd)}/mo -> ${formatUsd(l.costAfterUsd)}/mo remaining (${l.detail})`
    )
    .join("\n");

  const text = [
    `TokenTrim Report: ${result.workloadName}`,
    `Baseline: ${formatUsd(result.baselineMonthlyUsd)}/mo`,
    `Optimized: ${formatUsd(result.finalMonthlyUsd)}/mo`,
    `Total Savings: ${formatUsd(result.totalMonthlySavingsUsd)}/mo (${formatPercent(result.totalSavingsPercent)} | ${formatUsd(result.totalAnnualSavingsUsd)}/yr)`,
    "",
    "Breakdown by lever (fixed order):",
    leverLinesText,
    "",
    `Full report: ${reportUrl}`,
  ].join("\n");

  return { subject, html, text, reportUrl };
}

export async function sendReportEmail(
  params: { report: PublicReportRecord; toEmail: string },
  deps: { emailClient?: EmailClient; rawEnv?: Record<string, string | undefined> } = {}
): Promise<{ messageId: string; reportUrl: string }> {
  const env = parseServerEnv(deps.rawEnv);
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) {
    throw new Error("Email delivery is not configured (RESEND_API_KEY and EMAIL_FROM are required).");
  }

  const client: EmailClient = deps.emailClient ?? new Resend(env.RESEND_API_KEY);
  const appUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
  const content = buildReportEmailContent(params.report, appUrl);

  const { data, error } = await client.emails.send({
    from: env.EMAIL_FROM,
    to: params.toEmail,
    subject: content.subject,
    html: content.html,
    text: content.text,
  });

  if (error || !data?.id) {
    throw new Error(`Failed to send email: ${error?.message ?? "unknown Resend error"}`);
  }

  return {
    messageId: data.id,
    reportUrl: content.reportUrl,
  };
}
