export default function DashboardPage() {
  return (
    <div className="max-w-3xl space-y-6">
      <section>
        <h1 className="text-2xl font-bold">AgentTrace dashboard</h1>
        <p className="mt-2 text-trace-muted">
          An internal observability + eval platform for LLM agents. Inspect traces, run
          LLM-as-judge evals, compare variants, and steer agents via a human-in-the-loop queue.
        </p>
      </section>
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <a href="/traces" className="rounded-lg border border-white/10 bg-trace-panel p-4 hover:border-trace-accent">
          <h2 className="font-semibold">Traces</h2>
          <p className="text-sm text-trace-muted mt-1">Browse agent runs and open the waterfall viewer.</p>
        </a>
        <a href="/evals" className="rounded-lg border border-white/10 bg-trace-panel p-4 hover:border-trace-accent">
          <h2 className="font-semibold">Evals</h2>
          <p className="text-sm text-trace-muted mt-1">LLM-as-judge scoring across runs and suites.</p>
        </a>
        <a href="/experiments" className="rounded-lg border border-white/10 bg-trace-panel p-4 hover:border-trace-accent">
          <h2 className="font-semibold">Experiments</h2>
          <p className="text-sm text-trace-muted mt-1">Compare variants and read uplift at a glance.</p>
        </a>
        <a href="/interventions" className="rounded-lg border border-white/10 bg-trace-panel p-4 hover:border-trace-accent">
          <h2 className="font-semibold">Interventions</h2>
          <p className="text-sm text-trace-muted mt-1">Approve or reject agent proposals in real time.</p>
        </a>
      </section>
    </div>
  );
}
