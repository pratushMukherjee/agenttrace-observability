import { randomUUID } from 'crypto';
import { QUEUE_TOPICS, RunEvent, Span } from '../common/types';
import { TracesService } from '../traces/traces.service';
import { RabbitMQCompatQueue } from '../queue/queue.service';

/**
 * Deterministic seeded RNG so generated runs are stable across test runs.
 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface MatchmakerResult {
  runId: string;
  variant: string;
  chosenCandidate: string;
  confidence: number;
  spans: Span[];
  events: RunEvent[];
}

const CANDIDATES = [
  'alex@berkeley',
  'morgan@stanford',
  'riley@mit',
  'taylor@umich',
  'jordan@ucla',
  'casey@nyu',
  'sky@columbia',
  'rowan@yale',
];

/**
 * Simulates a matchmaker agent run. Emits spans (root agent + LLM + tool) and
 * a decision event. Publishes run.completed via the queue.
 */
export async function runMatchmaker(
  runId: string,
  variant: 'v1' | 'v2',
  traces: TracesService,
  queue: RabbitMQCompatQueue,
  clock: { now: () => number } = { now: () => Date.now() },
  seed: number = hashSeed(runId),
): Promise<MatchmakerResult> {
  const rng = mulberry32(seed);
  const base = clock.now();
  const spans: Span[] = [];
  const events: RunEvent[] = [];
  const spansByName = new Map<string, Span>();

  const rootId = randomUUID();
  const rootStart = base;

  const profileStart = rootStart + 5;
  const profileEnd = profileStart + 80 + Math.floor(rng() * 60);
  const profileSpan: Span = {
    id: randomUUID(),
    runId,
    parentId: rootId,
    name: 'llm.profile_understanding',
    kind: 'llm',
    startMs: profileStart,
    endMs: profileEnd,
    attributes: {
      provider: 'anthropic',
      model: variant === 'v2' ? 'claude-sonnet-4-5' : 'claude-haiku-4',
      costUsd: variant === 'v2' ? 0.012 : 0.004,
      promptTokens: 480,
      completionTokens: 120,
    },
    status: 'ok',
  };
  spans.push(profileSpan);
  spansByName.set(profileSpan.name, profileSpan);

  const embedStart = profileEnd + 2;
  const embedEnd = embedStart + 15 + Math.floor(rng() * 20);
  const embedSpan: Span = {
    id: randomUUID(),
    runId,
    parentId: rootId,
    name: 'tool.embedding_lookup',
    kind: 'tool',
    startMs: embedStart,
    endMs: embedEnd,
    attributes: { vectors: 200, index: 'college-profiles' },
    status: 'ok',
  };
  spans.push(embedSpan);
  spansByName.set(embedSpan.name, embedSpan);

  const scoreStart = embedEnd + 3;
  const scoreEnd = scoreStart + 60 + Math.floor(rng() * 40);
  const scoreSpan: Span = {
    id: randomUUID(),
    runId,
    parentId: rootId,
    name: 'llm.candidate_scoring',
    kind: 'llm',
    startMs: scoreStart,
    endMs: scoreEnd,
    attributes: {
      provider: 'anthropic',
      model: variant === 'v2' ? 'claude-sonnet-4-5' : 'claude-haiku-4',
      costUsd: variant === 'v2' ? 0.018 : 0.006,
      promptTokens: 820,
      completionTokens: 240,
    },
    status: 'ok',
  };
  spans.push(scoreSpan);
  spansByName.set(scoreSpan.name, scoreSpan);

  // Optional extra LLM span for variant v2 (refinement)
  let extraEnd = scoreEnd;
  if (variant === 'v2') {
    const refineStart = scoreEnd + 2;
    const refineEnd = refineStart + 40 + Math.floor(rng() * 30);
    const refineSpan: Span = {
      id: randomUUID(),
      runId,
      parentId: rootId,
      name: 'llm.refinement',
      kind: 'llm',
      startMs: refineStart,
      endMs: refineEnd,
      attributes: {
        provider: 'anthropic',
        model: 'claude-sonnet-4-5',
        costUsd: 0.009,
        promptTokens: 300,
        completionTokens: 80,
      },
      status: 'ok',
    };
    spans.push(refineSpan);
    spansByName.set(refineSpan.name, refineSpan);
    extraEnd = refineEnd;
  }

  const rootEnd = extraEnd + 5;
  const rootSpan: Span = {
    id: rootId,
    runId,
    parentId: null,
    name: 'matchmaker.run',
    kind: 'agent',
    startMs: rootStart,
    endMs: rootEnd,
    attributes: {
      agentName: 'matchmaker',
      variant,
    },
    status: 'ok',
  };
  spans.push(rootSpan);

  const candidate = CANDIDATES[Math.floor(rng() * CANDIDATES.length)];
  // confidence is biased by variant so experiment uplift is visible
  const baseConf = 0.5 + rng() * 0.3;
  const confidence = variant === 'v2' ? Math.min(1, baseConf + 0.12) : baseConf;
  events.push({
    type: 'decision',
    atMs: rootEnd - 1,
    payload: {
      runId,
      chosenCandidate: candidate,
      confidence: round(confidence, 3),
      variant,
    },
  });

  // ingest in a realistic "out of order" fashion: send non-root first, then root
  const nonRoot = spans.filter((s) => s.id !== rootId);
  const eventsWithRunId = events.map((e) => ({ ...e, runId }));
  await traces.ingest(nonRoot, eventsWithRunId);
  await traces.ingest([rootSpan], []);

  await queue.publish(QUEUE_TOPICS.runCompleted, { runId, variant });

  return {
    runId,
    variant,
    chosenCandidate: candidate,
    confidence: round(confidence, 3),
    spans,
    events,
  };
}

function hashSeed(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

function round(n: number, dp: number): number {
  const f = Math.pow(10, dp);
  return Math.round(n * f) / f;
}
