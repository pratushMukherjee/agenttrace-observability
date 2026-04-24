import { Span, SpanKind, SpanStatus } from '../common/types';

export interface IngestSpansDto {
  spans: Span[];
  events?: { runId: string; type: string; atMs: number; payload?: Record<string, unknown> }[];
}

export interface ListRunsQuery {
  agentName?: string;
  variant?: string;
  limit?: number;
}

export function isSpanKind(v: unknown): v is SpanKind {
  return v === 'agent' || v === 'llm' || v === 'tool' || v === 'http';
}

export function isSpanStatus(v: unknown): v is SpanStatus {
  return v === 'ok' || v === 'error';
}

export function validateSpan(span: unknown): string | null {
  if (!span || typeof span !== 'object') return 'span must be an object';
  const s = span as Record<string, unknown>;
  if (typeof s.id !== 'string' || !s.id) return 'span.id required';
  if (typeof s.runId !== 'string' || !s.runId) return 'span.runId required';
  if (typeof s.name !== 'string' || !s.name) return 'span.name required';
  if (!isSpanKind(s.kind)) return 'span.kind invalid';
  if (typeof s.startMs !== 'number') return 'span.startMs required';
  if (typeof s.endMs !== 'number') return 'span.endMs required';
  if (s.endMs < s.startMs) return 'span.endMs must be >= startMs';
  if (!isSpanStatus(s.status)) return 'span.status invalid';
  if (s.parentId !== undefined && s.parentId !== null && typeof s.parentId !== 'string') {
    return 'span.parentId must be string or null';
  }
  return null;
}
