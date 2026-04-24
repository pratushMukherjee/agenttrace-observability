export type SpanKind = 'agent' | 'llm' | 'tool' | 'http';
export type SpanStatus = 'ok' | 'error';

export interface Span {
  id: string;
  runId: string;
  parentId?: string | null;
  name: string;
  kind: SpanKind;
  startMs: number;
  endMs: number;
  attributes: Record<string, unknown>;
  status: SpanStatus;
}

export interface SpanNode extends Span {
  children: SpanNode[];
}

export interface RunEvent {
  type: string;
  atMs: number;
  payload: Record<string, unknown>;
}

export interface AgentRun {
  runId: string;
  agentName: string;
  variant: string;
  startMs: number;
  endMs: number;
  status: SpanStatus;
  rootSpan: SpanNode | null;
  spans: Span[];
  llmCost: number;
  events: RunEvent[];
}

export interface PerCriterionScore {
  name: string;
  score: number;
  passed: boolean;
  rationale: string;
}

export interface EvalResult {
  runId: string;
  suiteId: string;
  per_criterion: PerCriterionScore[];
  overall: number;
  passed: boolean;
  createdAt: number;
}

export interface ExperimentOutcome {
  variant: string;
  runIds: string[];
  metrics: {
    avgEvalScore: number;
    avgLatencyMs: number;
    customMetric: number;
    sampleSize: number;
  };
}

export interface ExperimentComparison {
  id: string;
  name: string;
  variants: string[];
  metricKey: string;
  outcomes: ExperimentOutcome[];
  winner: string | null;
  upliftPct: number;
  zScore: number;
  confidence: 'low' | 'medium' | 'high';
}

export interface Intervention {
  id: string;
  runId: string;
  action: string;
  proposal: Record<string, unknown>;
  status: 'pending' | 'approved' | 'rejected' | 'timeout';
  createdAt: number;
  decidedAt?: number;
  decidedBy?: string;
}
