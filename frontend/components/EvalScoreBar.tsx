'use client';

export interface EvalScoreBarProps {
  label: string;
  score: number; // 0..1
  threshold: number;
  passed: boolean;
}

/**
 * Simple score bar. Fills width-pct based on score and colors by pass state.
 */
export function EvalScoreBar({ label, score, threshold, passed }: EvalScoreBarProps) {
  const pct = Math.round(Math.max(0, Math.min(1, score)) * 100);
  const tPct = Math.round(Math.max(0, Math.min(1, threshold)) * 100);
  return (
    <div data-testid="eval-score-bar" className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span>{label}</span>
        <span className={passed ? 'text-emerald-400' : 'text-red-400'}>
          {pct}% (threshold {tPct}%)
        </span>
      </div>
      <div className="relative h-2 w-full rounded bg-white/10">
        <div
          data-testid="eval-score-fill"
          className={passed ? 'h-2 rounded bg-emerald-500' : 'h-2 rounded bg-red-500'}
          style={{ width: `${pct}%` }}
        />
        <div
          data-testid="eval-score-threshold"
          className="absolute top-0 h-2 w-[1px] bg-white/40"
          style={{ left: `${tPct}%` }}
        />
      </div>
    </div>
  );
}

export default EvalScoreBar;
