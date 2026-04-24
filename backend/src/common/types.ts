/**
 * Canonical domain types for AgentTrace.
 * Kept plain so they can be serialized over HTTP and consumed by the frontend.
 */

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

export interface EvalCriterion {
  name: string;
  prompt: string;
  threshold: number;
}

export interface EvalSuite {
  id: string;
  name: string;
  criteria: EvalCriterion[];
  targetAgent: string;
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

export interface Experiment {
  id: string;
  name: string;
  variants: string[];
  metricKey: string;
  outcomes: ExperimentOutcome[];
}

export interface ExperimentComparison extends Experiment {
  winner: string | null;
  upliftPct: number;
  zScore: number;
  confidence: 'low' | 'medium' | 'high';
}

export type InterventionStatus = 'pending' | 'approved' | 'rejected' | 'timeout';

export interface Intervention {
  id: string;
  runId: string;
  action: string;
  proposal: Record<string, unknown>;
  status: InterventionStatus;
  createdAt: number;
  decidedAt?: number;
  decidedBy?: string;
}

export const QUEUE_TOPICS = {
  runCompleted: 'run.completed',
  interventionPending: 'intervention.pending',
  interventionDecided: 'intervention.decided',
} as const;

export type QueueTopic = (typeof QUEUE_TOPICS)[keyof typeof QUEUE_TOPICS];
