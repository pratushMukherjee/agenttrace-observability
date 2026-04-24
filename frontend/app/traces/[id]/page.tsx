'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { api } from '@/lib/api';
import type { AgentRun } from '@/lib/types';
import WaterfallChart from '@/components/WaterfallChart';
import SpanTree from '@/components/SpanTree';

export default function TraceDetailPage() {
  const params = useParams<{ id: string }>();
  const runId = params?.id;
  const [run, setRun] = useState<AgentRun | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!runId) return;
    api
      .getRun(runId)
      .then((r) => setRun(r))
      .catch((e) => setErr(String(e)));
  }, [runId]);

  if (!runId) return null;
  if (err) return <div className="text-red-400 text-sm">{err}</div>;
  if (!run) return <div className="text-trace-muted text-sm">loading…</div>;

  return (
    <div className="max-w-5xl space-y-6">
      <header>
        <h1 className="text-xl font-semibold">Run {run.runId}</h1>
        <div className="text-sm text-trace-muted">
          agent={run.agentName} · variant={run.variant} · status={run.status} · cost=$
          {run.llmCost.toFixed(4)} · duration={run.endMs - run.startMs}ms
        </div>
      </header>
      <section>
        <h2 className="font-semibold mb-2">Waterfall</h2>
        <WaterfallChart spans={run.spans} />
      </section>
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded border border-white/10 bg-trace-panel p-3">
          <h2 className="font-semibold mb-2">Tree</h2>
          <SpanTree root={run.rootSpan} />
        </div>
        <div className="rounded border border-white/10 bg-trace-panel p-3">
          <h2 className="font-semibold mb-2">Events</h2>
          <ul className="text-sm space-y-1">
            {run.events.length === 0 ? (
              <li className="text-trace-muted">No events</li>
            ) : (
              run.events.map((e, i) => (
                <li key={i} className="font-mono text-xs">
                  <span className="text-trace-accent">{e.type}</span> — {JSON.stringify(e.payload)}
                </li>
              ))
            )}
          </ul>
        </div>
      </section>
    </div>
  );
}
