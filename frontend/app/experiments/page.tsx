'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { ExperimentComparison } from '@/lib/types';
import VariantDiff from '@/components/VariantDiff';

export default function ExperimentsPage() {
  const [rows, setRows] = useState<ExperimentComparison[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const list = await api.listExperiments();
        const compared = await Promise.all(list.map((e) => api.compareExperiment(e.id)));
        setRows(compared);
      } catch (e) {
        setErr(String(e));
      }
    }
    void load();
  }, []);

  return (
    <div className="max-w-4xl space-y-4">
      <h1 className="text-xl font-semibold">Experiments</h1>
      {err ? <div className="text-red-400 text-sm">{err}</div> : null}
      {!rows ? (
        <div className="text-trace-muted text-sm">loading…</div>
      ) : rows.length === 0 ? (
        <div className="text-trace-muted text-sm">No experiments. Seed to populate.</div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {rows.map((c) => (
            <VariantDiff key={c.id} comparison={c} />
          ))}
        </div>
      )}
    </div>
  );
}
