import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { Experiment, ExperimentComparison, ExperimentOutcome } from '../common/types';
import { EvalsService } from '../evals/evals.service';
import { TracesService } from '../traces/traces.service';
import { createLogger } from '../common/logger';

const log = createLogger('experiments');

@Schema({ collection: 'experiments' })
export class ExperimentDoc {
  @Prop({ required: true, unique: true, index: true })
  id!: string;

  @Prop({ required: true })
  name!: string;

  @Prop({ type: [String], default: [] })
  variants!: string[];

  @Prop({ required: true })
  metricKey!: string;

  @Prop({ type: Array, default: [] })
  outcomes!: ExperimentOutcome[];
}
export type ExperimentDocument = HydratedDocument<ExperimentDoc>;
export const ExperimentSchema = SchemaFactory.createForClass(ExperimentDoc);

@Injectable()
export class ExperimentsService {
  constructor(
    @InjectModel(ExperimentDoc.name) private readonly model: Model<ExperimentDoc>,
    private readonly traces: TracesService,
    private readonly evals: EvalsService,
  ) {}

  async upsert(experiment: Experiment): Promise<Experiment> {
    await this.model.updateOne({ id: experiment.id }, { $set: experiment }, { upsert: true });
    return experiment;
  }

  async get(id: string): Promise<Experiment | null> {
    const doc = await this.model.findOne({ id }).lean<ExperimentDoc>().exec();
    if (!doc) return null;
    return {
      id: doc.id,
      name: doc.name,
      variants: doc.variants ?? [],
      metricKey: doc.metricKey,
      outcomes: doc.outcomes ?? [],
    };
  }

  async list(): Promise<Experiment[]> {
    const docs = await this.model.find().lean<ExperimentDoc[]>().exec();
    return docs.map((d) => ({
      id: d.id,
      name: d.name,
      variants: d.variants ?? [],
      metricKey: d.metricKey,
      outcomes: d.outcomes ?? [],
    }));
  }

  async compare(id: string): Promise<ExperimentComparison> {
    const exp = await this.get(id);
    if (!exp) throw new NotFoundException(`experiment ${id} not found`);
    const outcomes: ExperimentOutcome[] = [];
    for (const variant of exp.variants) {
      const variantRuns = await this.traces.listRuns({ variant, limit: 200 });
      // limit to runs in the experiment's pre-recorded set if provided, otherwise use all
      const allowed = exp.outcomes.find((o) => o.variant === variant)?.runIds;
      const runs = allowed && allowed.length > 0 ? variantRuns.filter((r) => allowed.includes(r.runId)) : variantRuns;
      const latencies = runs.map((r) => r.endMs - r.startMs);
      const avgLatencyMs = latencies.length > 0 ? mean(latencies) : 0;
      // avg eval score: pull latest eval result for each run id
      const evalScores: number[] = [];
      for (const r of runs) {
        const results = await this.evals.listResults({ runId: r.runId, limit: 1 });
        if (results.length > 0) evalScores.push(results[0].overall);
      }
      const avgEvalScore = evalScores.length > 0 ? mean(evalScores) : 0;
      // custom metric: for matchmaker we read decision confidence from events.
      const customs: number[] = [];
      for (const r of runs) {
        const decision = r.events.find((e) => e.type === 'decision');
        const conf = Number(decision?.payload?.confidence ?? 0);
        if (Number.isFinite(conf) && conf > 0) customs.push(conf);
      }
      const customMetric = customs.length > 0 ? mean(customs) : 0;
      outcomes.push({
        variant,
        runIds: runs.map((r) => r.runId),
        metrics: {
          avgEvalScore: round(avgEvalScore, 3),
          avgLatencyMs: round(avgLatencyMs, 1),
          customMetric: round(customMetric, 3),
          sampleSize: runs.length,
        },
      });
    }
    // compute uplift: treatment (index 1) vs control (index 0) by metricKey
    const metricKey = exp.metricKey as keyof ExperimentOutcome['metrics'];
    const control = outcomes[0];
    const treatment = outcomes[1];
    let upliftPct = 0;
    let zScore = 0;
    let confidence: 'low' | 'medium' | 'high' = 'low';
    let winner: string | null = null;
    if (control && treatment) {
      const a = Number(control.metrics[metricKey] ?? 0);
      const b = Number(treatment.metrics[metricKey] ?? 0);
      upliftPct = a === 0 ? (b === 0 ? 0 : 100) : round(((b - a) / Math.abs(a)) * 100, 2);
      // z-score proxy: normalize pooled sample sizes
      const nA = control.metrics.sampleSize;
      const nB = treatment.metrics.sampleSize;
      if (nA > 0 && nB > 0) {
        const pooled = Math.sqrt(1 / nA + 1 / nB) || 1;
        zScore = round(Math.abs(b - a) / (0.1 * pooled), 2);
      }
      if (Math.abs(zScore) > 2.5 && Math.abs(upliftPct) > 5) confidence = 'high';
      else if (Math.abs(zScore) > 1.5 && Math.abs(upliftPct) > 2) confidence = 'medium';
      else confidence = 'low';
      if (b > a) winner = treatment.variant;
      else if (a > b) winner = control.variant;
    }
    log.info('experiment compared', { id, upliftPct, zScore, confidence, winner });
    return {
      ...exp,
      outcomes,
      upliftPct,
      zScore,
      confidence,
      winner,
    };
  }
}

function mean(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

function round(n: number, dp: number): number {
  const f = Math.pow(10, dp);
  return Math.round(n * f) / f;
}
