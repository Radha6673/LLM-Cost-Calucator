export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col justify-center px-6 py-16">
      <p className="text-sm font-medium uppercase tracking-wider text-slate-500">
        TokenTrim by Meterline
      </p>
      <h1 className="mt-2 text-4xl font-bold tracking-tight text-slate-900">
        LLM API Cost &amp; Savings Calculator
      </h1>
      <p className="mt-4 max-w-2xl text-lg text-slate-600">
        Describe your workload in plain English or fill in the manual form to get a deterministic
        cost breakdown across cheaper models, prompt caching, batch pricing, routing, and
        committed capacity.
      </p>
    </main>
  );
}
