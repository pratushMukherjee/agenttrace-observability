import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { randomUUID } from 'crypto';
import { Intervention, InterventionStatus, QUEUE_TOPICS } from '../common/types';
import { RabbitMQCompatQueue } from '../queue/queue.service';
import { InterventionDoc } from './interventions.schema';
import { createLogger } from '../common/logger';

const log = createLogger('interventions');

interface Pending {
  resolve: (status: InterventionStatus) => void;
  timer: NodeJS.Timeout;
}

@Injectable()
export class InterventionsService {
  private readonly pending = new Map<string, Pending>();

  constructor(
    @InjectModel(InterventionDoc.name) private readonly model: Model<InterventionDoc>,
    private readonly queue: RabbitMQCompatQueue,
  ) {}

  /**
   * Create a new intervention, emit an event, and return a Promise that resolves
   * when someone approves/rejects it, or rejects with a 'timeout' reason.
   */
  async requestApproval(
    runId: string,
    action: string,
    proposal: Record<string, unknown>,
    timeoutMs: number,
  ): Promise<{ id: string; decision: Promise<InterventionStatus> }> {
    const id = randomUUID();
    const doc: Intervention = {
      id,
      runId,
      action,
      proposal,
      status: 'pending',
      createdAt: Date.now(),
    };
    await this.model.create(doc);
    await this.queue.publish(QUEUE_TOPICS.interventionPending, doc);
    const decision = new Promise<InterventionStatus>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        // mark timeout in DB and publish before rejecting the promise so that
        // callers awaiting the rejection can subsequently observe the 'timeout'
        // status in a follow-up .get() without a race.
        const finalize = async () => {
          try {
            await this.model
              .updateOne({ id }, { $set: { status: 'timeout', decidedAt: Date.now() } })
              .exec();
          } catch (err) {
            log.warn('timeout update failed', { err: (err as Error).message });
          }
          try {
            await this.queue.publish(QUEUE_TOPICS.interventionDecided, { id, status: 'timeout' });
          } catch (err) {
            log.warn('timeout publish failed', { err: (err as Error).message });
          }
          reject(new Error('timeout'));
        };
        void finalize();
      }, timeoutMs);
      if (typeof timer.unref === 'function') timer.unref();
      this.pending.set(id, { resolve, timer });
    });
    return { id, decision };
  }

  async approve(id: string, decidedBy: string): Promise<Intervention> {
    return this.decide(id, 'approved', decidedBy);
  }

  async reject(id: string, decidedBy: string): Promise<Intervention> {
    return this.decide(id, 'rejected', decidedBy);
  }

  async list(opts: { status?: InterventionStatus; limit?: number } = {}): Promise<Intervention[]> {
    const q: Record<string, unknown> = {};
    if (opts.status) q.status = opts.status;
    const limit = Math.min(Math.max(opts.limit ?? 50, 1), 200);
    const docs = await this.model.find(q).sort({ createdAt: -1 }).limit(limit).lean<InterventionDoc[]>().exec();
    return docs.map((d) => ({
      id: d.id,
      runId: d.runId,
      action: d.action,
      proposal: d.proposal ?? {},
      status: d.status,
      createdAt: d.createdAt,
      decidedAt: d.decidedAt ?? undefined,
      decidedBy: d.decidedBy ?? undefined,
    }));
  }

  async get(id: string): Promise<Intervention | null> {
    const doc = await this.model.findOne({ id }).lean<InterventionDoc>().exec();
    if (!doc) return null;
    return {
      id: doc.id,
      runId: doc.runId,
      action: doc.action,
      proposal: doc.proposal ?? {},
      status: doc.status,
      createdAt: doc.createdAt,
      decidedAt: doc.decidedAt ?? undefined,
      decidedBy: doc.decidedBy ?? undefined,
    };
  }

  private async decide(
    id: string,
    status: 'approved' | 'rejected',
    decidedBy: string,
  ): Promise<Intervention> {
    const existing = await this.model.findOne({ id }).lean<InterventionDoc>().exec();
    if (!existing) throw new NotFoundException(`intervention ${id} not found`);
    if (existing.status !== 'pending') {
      // return the current state; idempotent if already decided
      return {
        id: existing.id,
        runId: existing.runId,
        action: existing.action,
        proposal: existing.proposal ?? {},
        status: existing.status,
        createdAt: existing.createdAt,
        decidedAt: existing.decidedAt ?? undefined,
        decidedBy: existing.decidedBy ?? undefined,
      };
    }
    const decidedAt = Date.now();
    await this.model.updateOne({ id }, { $set: { status, decidedAt, decidedBy } }).exec();
    const record = await this.get(id);
    if (!record) throw new NotFoundException(`intervention ${id} disappeared`);
    const pending = this.pending.get(id);
    if (pending) {
      clearTimeout(pending.timer);
      this.pending.delete(id);
      pending.resolve(status);
    }
    await this.queue.publish(QUEUE_TOPICS.interventionDecided, { id, status, decidedBy });
    log.info('intervention decided', { id, status, decidedBy });
    return record;
  }
}
