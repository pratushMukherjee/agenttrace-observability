'use client';

import type { Intervention } from '@/lib/types';

export interface InterventionCardProps {
  intervention: Intervention;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
}

export function InterventionCard({ intervention, onApprove, onReject }: InterventionCardProps) {
  return (
    <div data-testid="intervention-card" className="rounded-lg border border-white/10 bg-trace-panel p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xs uppercase tracking-wide text-trace-muted">{intervention.action}</div>
          <div className="text-sm font-mono">run: {intervention.runId}</div>
        </div>
        <span className="rounded bg-white/5 px-2 py-0.5 text-xs uppercase text-trace-muted">
          {intervention.status}
        </span>
      </div>
      <pre
        data-testid="intervention-proposal"
        className="overflow-x-auto rounded bg-black/40 p-3 text-xs"
      >
        {JSON.stringify(intervention.proposal, null, 2)}
      </pre>
      <div className="flex gap-2">
        <button
          type="button"
          data-testid="approve-btn"
          className="rounded bg-emerald-600 px-3 py-1 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-40"
          disabled={intervention.status !== 'pending'}
          onClick={() => onApprove(intervention.id)}
        >
          Approve
        </button>
        <button
          type="button"
          data-testid="reject-btn"
          className="rounded bg-red-600 px-3 py-1 text-sm font-medium text-white hover:bg-red-500 disabled:opacity-40"
          disabled={intervention.status !== 'pending'}
          onClick={() => onReject(intervention.id)}
        >
          Reject
        </button>
      </div>
    </div>
  );
}

export default InterventionCard;
