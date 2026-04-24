'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { AgentRun } from '@/lib/types';

export default function TracesIndexPage() {
  const [runs, setRuns] = useState<AgentRun[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    api
      .listRuns()
      .then((r) => setRuns(r))
      .catch((e) => setErr(String(e)));
  }, []);

  return (
    <div className="max-w-5xl space-y-4">
      <h1 className="text-xl font-semibold">Agent runs</h1>
      {err ? <div className="text-red-400 text-sm">{err}</div> : null}
      {!runs ? (
        <div className="text-trace-muted text-sm">loading…</div>
      ) : runs.length === 0 ? (
        <div className="text-trace-muted text-sm">No runs yet. Run the matchmaker demo or `npm run seed`.</div>
      ) : (
        <table className="w-full text-sm border border-white/10">
          <thead className="bg-white/5 text-left">
            <tr>
              <th className="px-3 py-2">runId</th>
              <th className="px-3 py-2">agent</th>
              <th className="px-3 py-2">variant</th>
              <th className="px-3 py-2">spans</th>
              <th className="px-3 py-2">duration</th>
              <th className="px-3 py-2">status</th>
            </tr>
          </thead>
          <tbody>
            {runs.map((r) => (
              <tr key={r.runId} className="border-t border-white/5 hover:bg-white/5">
                <td className="px-3 py-2 font-mono">
                  <a href={`/traces/${r.runId}`}>{r.runId}</a>
                </td>
                <td className="px-3 py-2">{r.agentName}</td>
                <td className="px-3 py-2">{r.variant}</td>
                <td className="px-3 py-2">{r.spans.length}</td>
                <td className="px-3 py-2">{r.endMs - r.startMs}ms</td>
                <td className="px-3 py-2">{r.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
