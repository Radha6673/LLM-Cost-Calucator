"use client";

import { useState, type FormEvent } from "react";

interface ReportActionsProps {
  slug: string;
  emailConfigured: boolean;
}

export function ReportActions({ slug, emailConfigured }: ReportActionsProps) {
  const [copied, setCopied] = useState(false);
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [emailStatus, setEmailStatus] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  async function handleCopyLink() {
    try {
      const shareUrl = `${window.location.origin}/report/${slug}`;
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  async function handleEmailSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEmailStatus(null);
    setSending(true);

    try {
      const response = await fetch(`/api/reports/${encodeURIComponent(slug)}/email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const data = (await response.json()) as { ok?: boolean; error?: string };

      if (!response.ok || !data.ok) {
        setEmailStatus({
          type: "error",
          message: data.error ?? "Failed to send email.",
        });
        return;
      }

      setEmailStatus({
        type: "success",
        message: `Report sent to ${email}.`,
      });
      setEmail("");
    } catch {
      setEmailStatus({
        type: "error",
        message: "Network error while sending email.",
      });
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="grid gap-6 md:grid-cols-2">
      {/* Shareable Link Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">Share this report</h2>
        <p className="mt-1 text-sm text-slate-600">
          Anyone with this link can view the deterministic breakdown without signing in.
        </p>
        <div className="mt-4 flex items-center gap-2">
          <code className="flex-1 truncate rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
            /report/{slug}
          </code>
          <button
            type="button"
            onClick={handleCopyLink}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-900 transition hover:border-slate-900"
          >
            {copied ? "Copied!" : "Copy link"}
          </button>
        </div>
      </div>

      {/* Email After Results Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">Email this breakdown</h2>
        <p className="mt-1 text-sm text-slate-600">
          Send a copy of the lever-by-lever summary and link to yourself or your team.
        </p>

        {emailConfigured ? (
          <form onSubmit={handleEmailSubmit} className="mt-4 space-y-3">
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-50"
              >
                {sending ? "Sending..." : "Send report"}
              </button>
            </div>
            {emailStatus ? (
              <p
                className={`text-xs font-medium ${
                  emailStatus.type === "success" ? "text-emerald-700" : "text-rose-700"
                }`}
              >
                {emailStatus.message}
              </p>
            ) : null}
          </form>
        ) : (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
            Email delivery is disabled until <code>RESEND_API_KEY</code> and{" "}
            <code>EMAIL_FROM</code> are configured on the server.
          </div>
        )}
      </div>
    </section>
  );
}
