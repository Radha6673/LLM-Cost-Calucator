import { NextResponse } from "next/server";
import { checkAiIntakeAvailability } from "@/lib/ai/spend-cap";

export const dynamic = "force-dynamic";

export async function GET() {
  const availability = await checkAiIntakeAvailability();
  return NextResponse.json({
    available: availability.available,
    reason: availability.reason ?? null,
  });
}
