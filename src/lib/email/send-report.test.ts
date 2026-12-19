import { describe, expect, it, vi } from "vitest";
import { calculateWorkloadCost } from "@/lib/calculator/engine";
import { workloadInputSchema } from "@/lib/calculator/schema";
import type { PublicReportRecord } from "@/lib/reports/repository";
import {
  buildReportEmailContent,
  type EmailClient,
  sendReportEmail,
} from "./send-report";

describe("send-report email helper", () => {
  const workloadInput = workloadInputSchema.parse({
    workloadName: "Support <Bot> & Triage",
    currentModelId: "claude-opus-5-5",
    monthlyRequests: 100_000,
    avgInputTokensPerRequest: 1_000,
    avgOutputTokensPerRequest: 200,
    cacheableInputPercent: 50,
    cacheHitRatePercent: 80,
    meterlinePlan: "committed_1y",
  });

  const report: PublicReportRecord = {
    id: "uuid-email-1",
    slug: "shareSlug1",
    workloadInput,
    calculationResult: calculateWorkloadCost(workloadInput),
    source: "manual",
    createdAt: "2026-12-19T00:00:00.000Z",
  };

  it("escapes HTML in workload names and links to public report URL", () => {
    const content = buildReportEmailContent(report, "https://tokentrim.example.com");
    expect(content.reportUrl).toBe("https://tokentrim.example.com/report/shareSlug1");
    expect(content.html).toContain("Support &lt;Bot&gt; &amp; Triage");
    expect(content.html).not.toContain("Support <Bot>");
    expect(content.text).toContain("https://tokentrim.example.com/report/shareSlug1");
  });

  it("sends email via Resend client when configured", async () => {
    const send = vi.fn().mockResolvedValue({ data: { id: "email_123" }, error: null });
    const mockEmailClient: EmailClient = { emails: { send } };

    const res = await sendReportEmail(
      { report, toEmail: "founder@example.com" },
      {
        emailClient: mockEmailClient,
        rawEnv: {
          NEXT_PUBLIC_APP_URL: "https://tokentrim.example.com",
          RESEND_API_KEY: "re_test_123",
          EMAIL_FROM: "TokenTrim <reports@example.com>",
        },
      }
    );

    expect(res.messageId).toBe("email_123");
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0].to).toBe("founder@example.com");
  });

  it("throws when RESEND_API_KEY or EMAIL_FROM is missing", async () => {
    await expect(
      sendReportEmail(
        { report, toEmail: "founder@example.com" },
        { rawEnv: {} }
      )
    ).rejects.toThrow("Email delivery is not configured");
  });
});
