import { AgentRun, EvalCriterion } from '../common/types';
import { JudgeOutput } from '../llm/llm.interface';

/**
 * Render a prompt for a real LLM judge. We expose this as a pure function so
 * tests can inspect the shape without needing SDK access.
 */
export function renderJudgePrompt(criterion: EvalCriterion, run: AgentRun): string {
  const spanSummary = run.spans
    .map((s) => `- [${s.kind}] ${s.name} (${s.endMs - s.startMs}ms, status=${s.status})`)
    .join('\n');
  const eventSummary = run.events
    .map((e) => `- ${e.type} @ ${new Date(e.atMs).toISOString()} :: ${JSON.stringify(e.payload)}`)
    .join('\n');
  return [
    `You are an evaluator for AI agent runs.`,
    `Criterion: ${criterion.name}`,
    `Criterion definition: ${criterion.prompt}`,
    `Threshold for pass: ${criterion.threshold}`,
    `---`,
    `Run metadata: agent=${run.agentName} variant=${run.variant} status=${run.status} spans=${run.spans.length}`,
    `Span timeline:\n${spanSummary}`,
    `Events:\n${eventSummary || '(none)'}`,
    `---`,
    `Respond in strict JSON: {"score": <number in [0,1]>, "rationale": "<short reason>"}`,
  ].join('\n');
}

/**
 * Parse a judge response. Tolerant of code fences.
 */
export function parseJudgeResponse(raw: string): JudgeOutput {
  const cleaned = raw
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/i, '')
    .trim();
  // extract first {...}
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end < 0) throw new Error('no JSON object in judge response');
  const jsonText = cleaned.slice(start, end + 1);
  const parsed = JSON.parse(jsonText) as Partial<JudgeOutput>;
  const score = typeof parsed.score === 'number' ? parsed.score : NaN;
  if (!Number.isFinite(score)) throw new Error('score missing');
  const clamped = Math.max(0, Math.min(1, score));
  const rationale = typeof parsed.rationale === 'string' ? parsed.rationale : '';
  return { score: clamped, rationale };
}

export function aggregateOverall(scores: number[]): number {
  if (scores.length === 0) return 0;
  const sum = scores.reduce((a, b) => a + b, 0);
  return Math.round((sum / scores.length) * 1000) / 1000;
}
