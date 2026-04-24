'use client';

import type { ExperimentComparison } from '@/lib/types';

export interface VariantDiffProps {
  comparison: ExperimentComparison;
}

export function VariantDiff({ comparison }: VariantDiffProps) {
  const up = comparison.upliftPct > 0;
  const color = up ? 'text-emerald-400' : comparison.upliftPct < 0 ? 'text-red-400' : 'text-trace-muted';
  const sign = comparison.upliftPct > 0 ? '+' : '';
  return (
    <div data-testid="variant-diff" className="rounded-lg border border-white/10 bg-trace-panel p-4 space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">{comparison.name}</h3>
        <span
          data-testid="variant-uplift"
          data-uplift={comparison.upliftPct}
          data-direction={up ? 'up' : comparison.upliftPct < 0 ? 'down' : 'flat'}
          className={`text-sm font-mono ${color}`}
        >
          {sign}
          {comparison.upliftPct}%
        </span>
      </div>
      <div className="text-xs text-trace-muted">
        metric: <span className="font-mono">{comparison.metricKey}</span>
        {' · '}z={comparison.zScore} · confidence: {comparison.confidence}
      </div>
      <div className="grid grid-cols-2 gap-4 text-sm">
        {comparison.outcomes.map((o) => (
          <div key={o.variant} className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-mono">{o.variant}</span>
              {comparison.winner === o.variant ? (
                <span className="rounded bg-emerald-600/30 px-2 text-emerald-300">winner</span>
              ) : null}
            </div>
            <dl className="text-xs grid grid-cols-2 gap-x-2 gap-y-0.5 text-trace-muted">
              <dt>avg eval</dt>
              <dd>{o.metrics.avgEvalScore}</dd>
              <dt>avg latency</dt>
              <dd>{o.metrics.avgLatencyMs}ms</dd>
              <dt>custom</dt>
              <dd>{o.metrics.customMetric}</dd>
              <dt>n</dt>
              <dd>{o.metrics.sampleSize}</dd>
            </dl>
          </div>
        ))}
      </div>
    </div>
  );
}

export default VariantDiff;
