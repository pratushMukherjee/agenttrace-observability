'use client';

import { useEffect, useState, useCallback } from 'react';
import { api } from '@/lib/api';
import type { Intervention } from '@/lib/types';
import InterventionCard from '@/components/InterventionCard';

export default function InterventionsPage() {
  const [pending, setPending] = useState<Intervention[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const list = await api.listInterventions();
      setPending(list);
    } catch (e) {
      setErr(String(e));
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const approve = useCallback(
    async (id: string) => {
      await api.approveIntervention(id, 'reviewer');
      await refresh();
    },
    [refresh],
  );
  const reject = useCallback(
    async (id: string) => {
      await api.rejectIntervention(id, 'reviewer');
      await refresh();
    },
    [refresh],
  );

  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="text-xl font-semibold">Pending interventions</h1>
      {err ? <div className="text-red-400 text-sm">{err}</div> : null}
      {!pending ? (
        <div className="text-trace-muted text-sm">loading…</div>
      ) : pending.length === 0 ? (
        <div className="text-trace-muted text-sm">Queue empty.</div>
      ) : (
        <div className="space-y-3">
          {pending.map((iv) => (
            <InterventionCard key={iv.id} intervention={iv} onApprove={approve} onReject={reject} />
          ))}
        </div>
      )}
    </div>
  );
}
