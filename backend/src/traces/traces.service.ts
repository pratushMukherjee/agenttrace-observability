import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  AgentRun,
  QUEUE_TOPICS,
  RunEvent,
  Span,
  SpanNode,
  SpanStatus,
} from '../common/types';
import { createLogger } from '../common/logger';
import { RabbitMQCompatQueue } from '../queue/queue.service';
import { RunEventDoc, SpanDoc } from './traces.schema';
import { validateSpan } from './traces.dto';

const log = createLogger('traces');

function deriveRunIdFromSpans(spans: Span[]): string {
  return spans.length > 0 ? spans[0].runId : '';
}

@Injectable()
export class TracesService {
  constructor(
    @InjectModel(SpanDoc.name) private readonly spanModel: Model<SpanDoc>,
    @InjectModel(RunEventDoc.name) private readonly eventModel: Model<RunEventDoc>,
    private readonly queue: RabbitMQCompatQueue,
  ) {}

  /**
   * Ingests spans (may arrive out-of-order) and events, persists them, and
   * emits run.completed when a root span closes for a run.
   */
  async ingest(spans: Span[], events: RunEvent[] = []): Promise<{ spans: number; events: number }> {
    for (const s of spans) {
      const err = validateSpan(s);
      if (err) throw new Error(`invalid span: ${err}`);
    }
    // upsert so duplicates don't blow up
    if (spans.length > 0) {
      const ops = spans.map((s) => ({
        updateOne: {
          filter: { id: s.id },
          update: {
            $set: {
              id: s.id,
              runId: s.runId,
              parentId: s.parentId ?? null,
              name: s.name,
              kind: s.kind,
              startMs: s.startMs,
              endMs: s.endMs,
              attributes: s.attributes ?? {},
              status: s.status,
            },
          },
          upsert: true,
        },
      }));
      await this.spanModel.bulkWrite(ops, { ordered: false });
    }
    if (events.length > 0) {
      const toInsert = events
        .map((e) => {
          const withRunId = e as RunEvent & { runId?: string };
          const runId = withRunId.runId ?? deriveRunIdFromSpans(spans);
          return {
            runId,
            type: e.type,
            atMs: e.atMs,
            payload: e.payload ?? {},
          };
        })
        .filter((e) => e.runId);
      if (toInsert.length > 0) await this.eventModel.insertMany(toInsert);
    }
    // determine which runs saw a root closure in this batch
    const runIdsWithRoot = new Set<string>();
    for (const s of spans) {
      if (s.parentId == null && s.kind === 'agent') runIdsWithRoot.add(s.runId);
    }
    for (const runId of runIdsWithRoot) {
      await this.queue.publish(QUEUE_TOPICS.runCompleted, { runId });
    }
    log.info('ingested', { spans: spans.length, events: events.length });
    return { spans: spans.length, events: events.length };
  }

  async recordEvent(runId: string, type: string, payload: Record<string, unknown> = {}): Promise<void> {
    await this.eventModel.create({ runId, type, atMs: Date.now(), payload });
  }

  async listRuns(opts: { agentName?: string; variant?: string; limit?: number } = {}): Promise<AgentRun[]> {
    const limit = Math.min(Math.max(opts.limit ?? 50, 1), 200);
    // find distinct runIds matching filters via root spans
    const rootMatch: Record<string, unknown> = { parentId: null, kind: 'agent' };
    if (opts.agentName) rootMatch['attributes.agentName'] = opts.agentName;
    if (opts.variant) rootMatch['attributes.variant'] = opts.variant;
    const roots = await this.spanModel
      .find(rootMatch)
      .sort({ startMs: -1 })
      .limit(limit)
      .lean<SpanDoc[]>()
      .exec();
    const runs: AgentRun[] = [];
    for (const root of roots) {
      const run = await this.getRun(root.runId);
      if (run) runs.push(run);
    }
    return runs;
  }

  async getRun(runId: string): Promise<AgentRun | null> {
    const [spanDocs, eventDocs] = await Promise.all([
      this.spanModel.find({ runId }).lean<SpanDoc[]>().exec(),
      this.eventModel.find({ runId }).sort({ atMs: 1 }).lean<RunEventDoc[]>().exec(),
    ]);
    if (spanDocs.length === 0) return null;
    const spans: Span[] = spanDocs.map((d) => ({
      id: d.id,
      runId: d.runId,
      parentId: d.parentId ?? null,
      name: d.name,
      kind: d.kind,
      startMs: d.startMs,
      endMs: d.endMs,
      attributes: d.attributes ?? {},
      status: d.status,
    }));
    const root = spans.find((s) => s.parentId == null && s.kind === 'agent') ?? null;
    const rootSpan = root ? this.buildTree(spans, root.id) : null;
    const startMs = Math.min(...spans.map((s) => s.startMs));
    const endMs = Math.max(...spans.map((s) => s.endMs));
    const status: SpanStatus = spans.some((s) => s.status === 'error') ? 'error' : 'ok';
    const llmCost = spans
      .filter((s) => s.kind === 'llm')
      .map((s) => Number(s.attributes?.costUsd ?? 0))
      .reduce((a, b) => a + b, 0);
    const agentName = String(root?.attributes?.agentName ?? root?.name ?? 'unknown-agent');
    const variant = String(root?.attributes?.variant ?? 'v1');
    return {
      runId,
      agentName,
      variant,
      startMs,
      endMs,
      status,
      rootSpan,
      spans,
      llmCost,
      events: eventDocs.map((e) => ({ type: e.type, atMs: e.atMs, payload: e.payload ?? {} })),
    };
  }

  /** Build a nested SpanNode tree rooted at the given span id. */
  private buildTree(spans: Span[], rootId: string): SpanNode | null {
    const byParent = new Map<string, Span[]>();
    for (const s of spans) {
      const key = s.parentId ?? '__root__';
      const arr = byParent.get(key) ?? [];
      arr.push(s);
      byParent.set(key, arr);
    }
    const rootSpan = spans.find((s) => s.id === rootId);
    if (!rootSpan) return null;
    const build = (span: Span): SpanNode => {
      const childSpans = (byParent.get(span.id) ?? []).sort((a, b) => a.startMs - b.startMs);
      return { ...span, children: childSpans.map(build) };
    };
    return build(rootSpan);
  }
}
