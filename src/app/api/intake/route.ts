import { NextResponse } from "next/server";
import { ZodError } from "zod";
import {
  extractWorkloadFromDescription,
  intakeRequestSchema,
} from "@/lib/ai/intake";
import {
  checkAiIntakeAvailability,
  recordAiIntakeUsage,
  type IntakeUnavailableReason,
} from "@/lib/ai/spend-cap";

export const dynamic = "force-dynamic";

function unavailableMessage(reason: IntakeUnavailableReason | undefined): string {
  switch (reason) {
    case "daily_cap_reached":
      return "Daily AI intake limit reached. Please use the manual form below.";
    case "not_configured":
      return "AI intake is not configured. Please fill in the manual form below.";
    case "spend_check_failed":
    default:
      return "AI intake is temporarily unavailable. Please use the manual form below.";
  }
}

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

  const parsed = intakeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid workload description.",
      },
      { status: 400 }
    );
  }

  const availability = await checkAiIntakeAvailability();
  if (!availability.available) {
    const status = availability.reason === "daily_cap_reached" ? 429 : 503;
    return NextResponse.json(
      {
        error: unavailableMessage(availability.reason),
        reason: availability.reason,
        fallbackToManual: true,
      },
      { status }
    );
  }

  try {
    const extraction = await extractWorkloadFromDescription(parsed.data.description);
    await recordAiIntakeUsage(extraction.usage);

    return NextResponse.json({
      fields: extraction.fields,
      assumptions: extraction.assumptions,
    });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        {
          error:
            "AI intake returned an invalid draft structure. Please use the manual form below.",
          fallbackToManual: true,
        },
        { status: 502 }
      );
    }

    console.error("AI intake extraction failed:", err);
    return NextResponse.json(
      {
        error:
          "Could not extract workload from description. Please fill in the manual form below.",
        fallbackToManual: true,
      },
      { status: 502 }
    );
  }
}
