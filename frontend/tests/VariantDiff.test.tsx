import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import VariantDiff from '@/components/VariantDiff';
import type { ExperimentComparison } from '@/lib/types';

function makeComparison(uplift: number, winner: string | null): ExperimentComparison {
  return {
    id: 'exp-1',
    name: 'test',
    metricKey: 'avgEvalScore',
    variants: ['v1', 'v2'],
    outcomes: [
      { variant: 'v1', runIds: [], metrics: { avgEvalScore: 0.5, avgLatencyMs: 200, customMetric: 0.5, sampleSize: 10 } },
      { variant: 'v2', runIds: [], metrics: { avgEvalScore: 0.7, avgLatencyMs: 180, customMetric: 0.6, sampleSize: 10 } },
    ],
    winner,
    upliftPct: uplift,
    zScore: 2.1,
    confidence: 'medium',
  };
}

describe('VariantDiff', () => {
  it('shows uplift with green (up) class when positive', () => {
    render(<VariantDiff comparison={makeComparison(20.5, 'v2')} />);
    const tag = screen.getByTestId('variant-uplift');
    expect(tag.getAttribute('data-direction')).toBe('up');
    expect(tag.textContent).toContain('+20.5%');
    expect(tag.className).toContain('text-emerald-400');
  });

  it('shows uplift with red (down) class when negative', () => {
    render(<VariantDiff comparison={makeComparison(-12.3, 'v1')} />);
    const tag = screen.getByTestId('variant-uplift');
    expect(tag.getAttribute('data-direction')).toBe('down');
    expect(tag.textContent).toContain('-12.3%');
    expect(tag.className).toContain('text-red-400');
  });
});
