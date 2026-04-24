'use client';

import type { Span } from '@/lib/types';

export interface WaterfallChartProps {
  spans: Span[];
  height?: number;
}

const KIND_COLORS: Record<string, string> = {
  agent: '#7f5af0',
  llm: '#2cb67d',
  tool: '#f5a524',
  http: '#3b82f6',
};

/**
 * Renders horizontal bars per span, positioned by start/end relative to the
 * run window. The caller passes a flat array of spans; we compute geometry.
 */
export function WaterfallChart({ spans, height = 24 }: WaterfallChartProps) {
  if (spans.length === 0) {
    return (
      <div data-testid="waterfall-empty" className="text-sm text-trace-muted">
        No spans to display.
      </div>
    );
  }
  const start = Math.min(...spans.map((s) => s.startMs));
  const end = Math.max(...spans.map((s) => s.endMs));
  const total = Math.max(end - start, 1);
  const sorted = [...spans].sort((a, b) => a.startMs - b.startMs);

  return (
    <div data-testid="waterfall-chart" className="flex flex-col gap-1">
      <div className="text-xs text-trace-muted">Total duration: {total}ms</div>
      <svg
        data-testid="waterfall-svg"
        role="img"
        aria-label="waterfall-chart"
        width="100%"
        height={sorted.length * (height + 4)}
        viewBox={`0 0 1000 ${sorted.length * (height + 4)}`}
        preserveAspectRatio="none"
      >
        {sorted.map((span, i) => {
          const x = ((span.startMs - start) / total) * 1000;
          const w = Math.max(((span.endMs - span.startMs) / total) * 1000, 2);
          const y = i * (height + 4);
          const fill = KIND_COLORS[span.kind] ?? '#6b7280';
          return (
            <g key={span.id} data-testid="span-bar" data-span-id={span.id}>
              <rect
                x={x}
                y={y}
                width={w}
                height={height}
                rx={3}
                fill={fill}
                fillOpacity={span.status === 'error' ? 0.4 : 0.9}
                data-testid="span-rect"
                data-start={span.startMs}
                data-end={span.endMs}
                data-width-pct={w}
              />
              <text
                x={x + 4}
                y={y + height / 2 + 4}
                fontSize={11}
                fill="#e5e7eb"
                className="select-none"
              >
                {span.name} ({span.endMs - span.startMs}ms)
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default WaterfallChart;
