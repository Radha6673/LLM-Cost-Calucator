"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { IntakeUnavailableReason } from "@/lib/ai/spend-cap";
import type { WorkloadInput } from "@/lib/calculator/schema";
import { formatTokens } from "@/lib/format";
import type { ModelPricing } from "@/lib/pricing/models";
import type { MeterlineCommitmentTier, MeterlinePlan } from "@/lib/pricing/tiers";
import type { ReportSource } from "@/lib/reports/repository";

interface WorkloadWorkbenchProps {
  initialIntakeAvailable: boolean;
  initialIntakeReason: IntakeUnavailableReason | null;
  models: readonly ModelPricing[];
  meterlinePlans: Record<MeterlineCommitmentTier, MeterlinePlan>;
  pricingCheckedAt: string;
}

interface FormState {
  workloadName: string;
  currentModelId: string;
  targetModelId: string;
  economyModelId: string;
  monthlyRequests: number;
  avgInputTokensPerRequest: number;
  avgOutputTokensPerRequest: number;
  routedToEconomyPercent: number;
  cacheableInputPercent: number;
  cacheHitRatePercent: number;
  batchEligiblePercent: number;
  meterlinePlan: MeterlineCommitmentTier;
}

const DEFAULT_FORM_STATE: FormState = {
  workloadName: "Customer Support Copilot",
  currentModelId: "claude-opus-5-5",
  targetModelId: "",
  economyModelId: "",
  monthlyRequests: 250_000,
  avgInputTokensPerRequest: 2_000,
  avgOutputTokensPerRequest: 450,
  routedToEconomyPercent: 50,
  cacheableInputPercent: 60,
  cacheHitRatePercent: 85,
  batchEligiblePercent: 20,
  meterlinePlan: "committed_1y",
};

const WORKLOAD_PRESETS: Array<{
  label: string;
  description: string;
  state: FormState;
}> = [
  {
    label: "Support Agent",
    description:
      "We run 250,000 customer support chats a month on Claude Opus 5.5 (~2,000 input tokens with a shared 1,200-token policy prompt, ~450 output tokens). About half are simple FAQ lookups, and 20% of follow-up summaries can run async.",
    state: DEFAULT_FORM_STATE,
  },
  {
    label: "Nightly Doc Pipeline",
    description:
      "We process 1.2M PDFs per month overnight using GPT-4o. Each doc averages 3,500 input tokens (with a 1,400-token extraction rubric) and 600 output tokens. Latency is flexible within 24 hours.",
    state: {
      workloadName: "Nightly Document Extraction",
      currentModelId: "gpt-4o",
      targetModelId: "gpt-4.1",
      economyModelId: "gpt-4.1-mini",
      monthlyRequests: 1_200_000,
      avgInputTokensPerRequest: 3_500,
      avgOutputTokensPerRequest: 600,
      routedToEconomyPercent: 40,
      cacheableInputPercent: 40,
      cacheHitRatePercent: 90,
      batchEligiblePercent: 100,
      meterlinePlan: "committed_2y",
    },
  },
  {
    label: "Code Review Assistant",
    description:
      "Engineering PR reviewer on Gemini 2.5 Pro handling 80k reviews/mo with 4,000 input tokens (half static repo rules) and 800 output tokens. Real-time, 30% trivial lint checks.",
    state: {
      workloadName: "PR Code Review Assistant",
      currentModelId: "gemini-2.5-pro",
      targetModelId: "",
      economyModelId: "gemini-2.5-flash",
      monthlyRequests: 80_000,
      avgInputTokensPerRequest: 4_000,
      avgOutputTokensPerRequest: 800,
      routedToEconomyPercent: 30,
      cacheableInputPercent: 50,
      cacheHitRatePercent: 80,
      batchEligiblePercent: 0,
      meterlinePlan: "committed_1y",
    },
  },
];

function unavailableBannerText(reason: IntakeUnavailableReason | null): string {
  switch (reason) {
    case "daily_cap_reached":
      return "Plain-English AI intake has reached today's spend cap and switched off automatically. The manual calculator below works normally.";
    case "not_configured":
      return "Plain-English AI intake is disabled because neither GEMINI_API_KEY nor ANTHROPIC_API_KEY is configured. Fill in the manual form or pick a preset below.";
    case "spend_check_failed":
    default:
      return "Plain-English AI intake is temporarily unavailable because daily spend could not be verified. The manual calculator below remains available.";
  }
}

export function WorkloadWorkbench({
  initialIntakeAvailable,
  initialIntakeReason,
  models,
  meterlinePlans,
  pricingCheckedAt,
}: WorkloadWorkbenchProps) {
  const router = useRouter();
  const [intakeAvailable, setIntakeAvailable] = useState(initialIntakeAvailable);
  const [intakeReason, setIntakeReason] = useState<IntakeUnavailableReason | null>(
    initialIntakeReason
  );
  const [description, setDescription] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [intakeError, setIntakeError] = useState<string | null>(null);
  const [assumptions, setAssumptions] = useState<string[]>([]);
  const [source, setSource] = useState<ReportSource>("manual");

  const [form, setForm] = useState<FormState>(DEFAULT_FORM_STATE);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const totalInputTokens = form.monthlyRequests * form.avgInputTokensPerRequest;
  const totalOutputTokens = form.monthlyRequests * form.avgOutputTokensPerRequest;

  async function handleExtract() {
    setIntakeError(null);
    setExtracting(true);
    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description }),
      });

      const data = (await response.json()) as {
        fields?: WorkloadInput;
        assumptions?: string[];
        error?: string;
        reason?: IntakeUnavailableReason;
        fallbackToManual?: boolean;
      };

      if (!response.ok || !data.fields) {
        if (data.reason) {
          setIntakeAvailable(false);
          setIntakeReason(data.reason);
        }
        setIntakeError(data.error ?? "Could not extract fields. Please edit the manual form.");
        return;
      }

      const f = data.fields;
      setForm({
        workloadName: f.workloadName ?? "Extracted Workload",
        currentModelId: f.currentModelId,
        targetModelId: f.targetModelId ?? "",
        economyModelId: f.economyModelId ?? "",
        monthlyRequests: f.monthlyRequests,
        avgInputTokensPerRequest: f.avgInputTokensPerRequest,
        avgOutputTokensPerRequest: f.avgOutputTokensPerRequest,
        routedToEconomyPercent: f.routedToEconomyPercent ?? 0,
        cacheableInputPercent: f.cacheableInputPercent ?? 0,
        cacheHitRatePercent: f.cacheHitRatePercent ?? 0,
        batchEligiblePercent: f.batchEligiblePercent ?? 0,
        meterlinePlan: f.meterlinePlan ?? "none",
      });
      setAssumptions(data.assumptions ?? []);
      setSource("ai_intake");
    } catch {
      setIntakeError("Network error during AI extraction. Please fill in the manual form below.");
    } finally {
      setExtracting(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);
    setSubmitting(true);

    const payload: WorkloadInput = {
      workloadName: form.workloadName,
      currentModelId: form.currentModelId,
      targetModelId: form.targetModelId || undefined,
      economyModelId: form.economyModelId || undefined,
      monthlyRequests: Number(form.monthlyRequests),
      avgInputTokensPerRequest: Number(form.avgInputTokensPerRequest),
      avgOutputTokensPerRequest: Number(form.avgOutputTokensPerRequest),
      routedToEconomyPercent: Number(form.routedToEconomyPercent),
      cacheableInputPercent: Number(form.cacheableInputPercent),
      cacheHitRatePercent: Number(form.cacheHitRatePercent),
      batchEligiblePercent: Number(form.batchEligiblePercent),
      meterlinePlan: form.meterlinePlan,
    };

    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: payload, source }),
      });

      const data = (await response.json()) as {
        reportUrl?: string;
        error?: string;
      };

      if (!response.ok || !data.reportUrl) {
        setSubmitError(data.error ?? "Failed to calculate and save report.");
        setSubmitting(false);
        return;
      }

      router.push(data.reportUrl);
    } catch {
      setSubmitError("Network error while saving report. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Quick Presets */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Try a workload:
        </span>
        {WORKLOAD_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => {
              setForm(preset.state);
              setDescription(preset.description);
              setAssumptions([]);
              setSource("manual");
              setIntakeError(null);
            }}
            className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
          >
            {preset.label}
          </button>
        ))}
      </div>

      {/* Section 1: Plain-English Intake */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
              Step 1 (Optional)
            </span>
            <h2 className="mt-2 text-lg font-semibold text-slate-900">
              Describe your workload in plain English
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              AI intake extracts structured parameters into the form below so you can review and
              adjust every number before deterministic math runs.
            </p>
          </div>
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-medium ${
              intakeAvailable
                ? "bg-emerald-50 text-emerald-700"
                : "bg-amber-50 text-amber-800"
            }`}
          >
            {intakeAvailable ? "AI intake ready" : "Manual mode active"}
          </span>
        </div>

        {intakeAvailable ? (
          <div className="mt-4 space-y-3">
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              maxLength={4000}
              placeholder="Example: We run 400k customer support messages/month on Claude Opus 5.5, ~1,800 input tokens with a 1,000-token static system prompt and ~400 output tokens. Half are simple FAQ questions."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                {description.length}/4,000 characters
              </span>
              <button
                type="button"
                onClick={handleExtract}
                disabled={extracting || description.trim().length < 10}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {extracting ? "Extracting fields..." : "Extract into form"}
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {unavailableBannerText(intakeReason)}
          </div>
        )}

        {intakeError ? (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {intakeError}
          </div>
        ) : null}

        {assumptions.length > 0 ? (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
              AI-extracted assumptions — verify in the form below
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-emerald-950">
              {assumptions.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      {/* Section 2: Review & Deterministic Form */}
      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
              Step 2
            </span>
            <h2 className="mt-2 text-lg font-semibold text-slate-900">
              Review parameters &amp; calculate savings
            </h2>
          </div>
          <div className="rounded-lg bg-slate-50 px-3 py-2 text-right text-xs text-slate-600">
            <div>
              Monthly volume:{" "}
              <strong className="text-slate-900">{formatTokens(totalInputTokens)} in</strong> /{" "}
              <strong className="text-slate-900">{formatTokens(totalOutputTokens)} out</strong>
            </div>
            <div className="text-[11px] text-slate-500">Prices checked {pricingCheckedAt}</div>
          </div>
        </div>

        {/* Workload & Volume */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="workloadName" className="block text-sm font-medium text-slate-700">
              Workload name
            </label>
            <input
              id="workloadName"
              type="text"
              maxLength={120}
              value={form.workloadName}
              onChange={(e) => setForm({ ...form, workloadName: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="monthlyRequests" className="block text-sm font-medium text-slate-700">
              Monthly requests
            </label>
            <input
              id="monthlyRequests"
              type="number"
              min={1}
              max={1_000_000_000}
              required
              value={form.monthlyRequests}
              onChange={(e) =>
                setForm({ ...form, monthlyRequests: Math.max(1, Number(e.target.value) || 1) })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="avgInputTokens"
                className="block text-sm font-medium text-slate-700"
              >
                Avg input tokens
              </label>
              <input
                id="avgInputTokens"
                type="number"
                min={1}
                max={2_000_000}
                required
                value={form.avgInputTokensPerRequest}
                onChange={(e) =>
                  setForm({
                    ...form,
                    avgInputTokensPerRequest: Math.max(1, Number(e.target.value) || 1),
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="avgOutputTokens"
                className="block text-sm font-medium text-slate-700"
              >
                Avg output tokens
              </label>
              <input
                id="avgOutputTokens"
                type="number"
                min={0}
                max={2_000_000}
                required
                value={form.avgOutputTokensPerRequest}
                onChange={(e) =>
                  setForm({
                    ...form,
                    avgOutputTokensPerRequest: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Lever 1: Model Choice & Routing */}
        <div className="space-y-4 rounded-xl border border-slate-100 bg-slate-50/70 p-4">
          <h3 className="text-sm font-semibold text-slate-900">
            Lever 1 — Model choice &amp; routing
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="currentModelId" className="block text-sm font-medium text-slate-700">
                Current model
              </label>
              <select
                id="currentModelId"
                value={form.currentModelId}
                onChange={(e) => setForm({ ...form, currentModelId: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              >
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.displayName} (${m.inputPer1M}/${m.outputPer1M} per 1M)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="targetModelId" className="block text-sm font-medium text-slate-700">
                Target primary model
              </label>
              <select
                id="targetModelId"
                value={form.targetModelId}
                onChange={(e) => setForm({ ...form, targetModelId: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              >
                <option value="">Auto-recommend step-down (same provider)</option>
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.displayName} (${m.inputPer1M}/${m.outputPer1M} per 1M)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="routedToEconomyPercent"
                className="block text-sm font-medium text-slate-700"
              >
                Traffic routed to economy tier ({form.routedToEconomyPercent}%)
              </label>
              <input
                id="routedToEconomyPercent"
                type="range"
                min={0}
                max={100}
                step={5}
                value={form.routedToEconomyPercent}
                onChange={(e) =>
                  setForm({ ...form, routedToEconomyPercent: Number(e.target.value) })
                }
                className="mt-2 w-full accent-slate-900"
              />
            </div>

            <div>
              <label htmlFor="economyModelId" className="block text-sm font-medium text-slate-700">
                Economy routing model
              </label>
              <select
                id="economyModelId"
                value={form.economyModelId}
                disabled={form.routedToEconomyPercent === 0}
                onChange={(e) => setForm({ ...form, economyModelId: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-400 focus:border-slate-900 focus:outline-none"
              >
                <option value="">Auto-recommend economy (same provider)</option>
                {models
                  .filter((m) => m.tier === "economy")
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.displayName} (${m.inputPer1M}/${m.outputPer1M} per 1M)
                    </option>
                  ))}
              </select>
            </div>
          </div>
        </div>

        {/* Lever 2 & 3: Caching & Batch */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-3 rounded-xl border border-slate-100 bg-slate-50/70 p-4">
            <h3 className="text-sm font-semibold text-slate-900">Lever 2 — Prompt caching</h3>
            <div>
              <label
                htmlFor="cacheableInputPercent"
                className="block text-xs font-medium text-slate-700"
              >
                Cacheable static prefix ({form.cacheableInputPercent}% of input)
              </label>
              <input
                id="cacheableInputPercent"
                type="range"
                min={0}
                max={100}
                step={5}
                value={form.cacheableInputPercent}
                onChange={(e) =>
                  setForm({ ...form, cacheableInputPercent: Number(e.target.value) })
                }
                className="mt-1.5 w-full accent-slate-900"
              />
            </div>
            <div>
              <label
                htmlFor="cacheHitRatePercent"
                className="block text-xs font-medium text-slate-700"
              >
                Expected cache hit rate ({form.cacheHitRatePercent}%)
              </label>
              <input
                id="cacheHitRatePercent"
                type="range"
                min={0}
                max={100}
                step={5}
                disabled={form.cacheableInputPercent === 0}
                value={form.cacheHitRatePercent}
                onChange={(e) =>
                  setForm({ ...form, cacheHitRatePercent: Number(e.target.value) })
                }
                className="mt-1.5 w-full accent-slate-900 disabled:opacity-40"
              />
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-slate-100 bg-slate-50/70 p-4">
            <h3 className="text-sm font-semibold text-slate-900">Lever 3 — Batch pricing</h3>
            <div>
              <label
                htmlFor="batchEligiblePercent"
                className="block text-xs font-medium text-slate-700"
              >
                Async / 24h batch-eligible workload ({form.batchEligiblePercent}%)
              </label>
              <input
                id="batchEligiblePercent"
                type="range"
                min={0}
                max={100}
                step={5}
                value={form.batchEligiblePercent}
                onChange={(e) =>
                  setForm({ ...form, batchEligiblePercent: Number(e.target.value) })
                }
                className="mt-1.5 w-full accent-slate-900"
              />
              <p className="mt-2 text-xs text-slate-500">
                Applies the provider&apos;s 50% Batch API discount to remaining spend after model
                choice and caching.
              </p>
            </div>
          </div>
        </div>

        {/* Lever 4: Meterline Committed Capacity */}
        <div className="space-y-3 rounded-xl border border-slate-100 bg-slate-50/70 p-4">
          <h3 className="text-sm font-semibold text-slate-900">
            Lever 4 — Meterline committed capacity
          </h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {(Object.keys(meterlinePlans) as MeterlineCommitmentTier[]).map((planKey) => {
              const plan = meterlinePlans[planKey];
              const selected = form.meterlinePlan === planKey;
              return (
                <button
                  key={planKey}
                  type="button"
                  onClick={() => setForm({ ...form, meterlinePlan: planKey })}
                  className={`rounded-xl border p-3 text-left transition ${
                    selected
                      ? "border-slate-900 bg-white ring-1 ring-slate-900"
                      : "border-slate-200 bg-white/60 hover:border-slate-300"
                  }`}
                >
                  <div className="text-xs font-semibold text-slate-900">{plan.label}</div>
                  <div className="mt-1 text-[11px] leading-snug text-slate-500">
                    {plan.description}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {submitError ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {submitError}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <p className="text-xs text-slate-500">
            Levers apply in fixed order: Model choice &rarr; Prompt caching &rarr; Batch &rarr;
            Meterline discount.
          </p>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? "Calculating & saving..." : "Calculate & Save Report"}
          </button>
        </div>
      </form>
    </div>
  );
}
