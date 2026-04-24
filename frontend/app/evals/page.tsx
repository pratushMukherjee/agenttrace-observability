'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { EvalResult } from '@/lib/types';
import EvalScoreBar from '@/components/EvalScoreBar';

export default function EvalsPage() {
  const [results, setResults] = useState<EvalResult[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    api
      .listEvalResults()
      .then((r) => setResults(r))
      .catch((e) => setErr(String(e)));
  }, []);

  return (
    <div className="max-w-4xl space-y-4">
      <h1 className="text-xl font-semibold">Eval results</h1>
      {err ? <div className="text-red-400 text-sm">{err}</div> : null}
      {!results ? (
        <div className="text-trace-muted text-sm">loading…</div>
      ) : results.length === 0 ? (
        <div className="text-trace-muted text-sm">No eval results. Run `npm run seed` to populate.</div>
      ) : (
        <ul className="space-y-4">
          {results.map((r) => (
            <li key={`${r.suiteId}:${r.runId}:${r.createdAt}`} className="rounded border border-white/10 bg-trace-panel p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="font-mono text-sm">
                  {r.runId} · suite {r.suiteId}
                </div>
                <div className={r.passed ? 'text-emerald-400' : 'text-red-400'}>
                  overall {Math.round(r.overall * 100)}%
                </div>
              </div>
              <div className="space-y-2">
                {r.per_criterion.map((c) => (
                  <EvalScoreBar key={c.name} label={c.name} score={c.score} threshold={0.5} passed={c.passed} />
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
