import { NextResponse } from "next/server";
import { z } from "zod";
import { sendReportEmail } from "@/lib/email/send-report";
import { parseServerEnv } from "@/lib/env";
import {
  getPublicReportBySlug,
  markReportEmailSent,
} from "@/lib/reports/repository";

export const dynamic = "force-dynamic";

const emailRequestSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address.").max(254),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = emailRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid email address." },
      { status: 400 }
    );
  }

  const env = parseServerEnv();
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) {
    return NextResponse.json(
      { error: "Email delivery is not configured on this server." },
      { status: 503 }
    );
  }

  try {
    const report = await getPublicReportBySlug(slug);
    if (!report) {
      return NextResponse.json({ error: "Report not found." }, { status: 404 });
    }

    const sent = await sendReportEmail({
      report,
      toEmail: parsed.data.email,
    });
    await markReportEmailSent(slug, parsed.data.email);

    return NextResponse.json({
      ok: true,
      messageId: sent.messageId,
    });
  } catch (err) {
    console.error("Failed to send report email:", err);
    return NextResponse.json(
      { error: "Could not send report email. Please try again later." },
      { status: 502 }
    );
  }
}
