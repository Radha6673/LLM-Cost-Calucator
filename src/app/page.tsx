import { checkAiIntakeAvailability } from "@/lib/ai/spend-cap";
import { WorkloadWorkbench } from "@/components/WorkloadWorkbench";
import { MODEL_PRICES, PRICING_LAST_CHECKED } from "@/lib/pricing/models";
import { METERLINE_PLANS } from "@/lib/pricing/tiers";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const intakeAvailability = await checkAiIntakeAvailability();

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <header className="mb-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            TokenTrim by Meterline
          </div>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            See what your LLM APIs cost — and where you can spend less
          </h1>
          <p className="mt-3 max-w-2xl text-base text-slate-600">
            Describe your workload in plain English or enter your numbers directly. Every estimate
            uses deterministic math across a fixed optimization order so savings are never counted
            twice.
          </p>
        </header>

        <WorkloadWorkbench
          initialIntakeAvailable={intakeAvailability.available}
          initialIntakeReason={intakeAvailability.reason ?? null}
          models={MODEL_PRICES}
          meterlinePlans={METERLINE_PLANS}
          pricingCheckedAt={PRICING_LAST_CHECKED}
        />
      </div>
    </main>
  );
}
