import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import WaterfallChart from '@/components/WaterfallChart';
import type { Span } from '@/lib/types';

function makeSpan(id: string, name: string, start: number, end: number, kind: Span['kind'] = 'llm'): Span {
  return { id, runId: 'r1', parentId: null, name, kind, startMs: start, endMs: end, attributes: {}, status: 'ok' };
}

describe('WaterfallChart', () => {
  it('renders a bar per span with correct relative widths', () => {
    const spans: Span[] = [
      makeSpan('a', 'agent.run', 0, 200, 'agent'),
      makeSpan('b', 'llm.profile', 10, 110, 'llm'),
      makeSpan('c', 'tool.embed', 120, 140, 'tool'),
    ];
    render(<WaterfallChart spans={spans} />);
    const svg = screen.getByTestId('waterfall-svg');
    expect(svg).toBeInTheDocument();
    const rects = screen.getAllByTestId('span-rect');
    expect(rects).toHaveLength(3);
    // check relative widths (viewBox-space: 0..1000 over total=200)
    const widths = rects.map((r) => Number(r.getAttribute('data-width-pct')));
    // agent.run spans full 200ms window -> 1000 units
    expect(widths[0]).toBeCloseTo(1000, 0);
    // llm.profile 100/200 -> 500
    expect(widths[1]).toBeCloseTo(500, 0);
    // tool.embed 20/200 -> 100
    expect(widths[2]).toBeCloseTo(100, 0);
  });

  it('renders empty state when no spans', () => {
    render(<WaterfallChart spans={[]} />);
    expect(screen.getByTestId('waterfall-empty')).toBeInTheDocument();
  });
});
