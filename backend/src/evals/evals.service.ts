import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { EvalResult, EvalSuite, PerCriterionScore } from '../common/types';
import { LLM_SERVICE, LLMService } from '../llm/llm.interface';
import { TracesService } from '../traces/traces.service';
import { aggregateOverall } from './judge';
import { EvalResultDoc, EvalSuiteDoc } from './eval-suite.schema';
import { createLogger } from '../common/logger';

const log = createLogger('evals');

@Injectable()
export class EvalsService {
  constructor(
    @InjectModel(EvalSuiteDoc.name) private readonly suiteModel: Model<EvalSuiteDoc>,
    @InjectModel(EvalResultDoc.name) private readonly resultModel: Model<EvalResultDoc>,
    @Inject(LLM_SERVICE) private readonly llm: LLMService,
    private readonly traces: TracesService,
  ) {}

  async upsertSuite(suite: EvalSuite): Promise<EvalSuite> {
    await this.suiteModel.updateOne({ id: suite.id }, { $set: suite }, { upsert: true });
    return suite;
  }

  async getSuite(id: string): Promise<EvalSuite | null> {
    const doc = await this.suiteModel.findOne({ id }).lean<EvalSuiteDoc>().exec();
    if (!doc) return null;
    return {
      id: doc.id,
      name: doc.name,
      targetAgent: doc.targetAgent,
      criteria: doc.criteria ?? [],
    };
  }

  async listSuites(): Promise<EvalSuite[]> {
    const docs = await this.suiteModel.find().lean<EvalSuiteDoc[]>().exec();
    return docs.map((d) => ({
      id: d.id,
      name: d.name,
      targetAgent: d.targetAgent,
      criteria: d.criteria ?? [],
    }));
  }

  async runEval(suiteId: string, runId: string): Promise<EvalResult> {
    const suite = await this.getSuite(suiteId);
    if (!suite) throw new NotFoundException(`eval suite ${suiteId} not found`);
    const run = await this.traces.getRun(runId);
    if (!run) throw new NotFoundException(`run ${runId} not found`);

    const perCriterion: PerCriterionScore[] = [];
    for (const criterion of suite.criteria) {
      const out = await this.llm.judge(criterion, run);
      perCriterion.push({
        name: criterion.name,
        score: out.score,
        passed: out.score >= criterion.threshold,
        rationale: out.rationale,
      });
    }
    const overall = aggregateOverall(perCriterion.map((p) => p.score));
    // overall pass: all criteria must pass
    const passed = perCriterion.every((p) => p.passed);
    const result: EvalResult = {
      runId,
      suiteId,
      per_criterion: perCriterion,
      overall,
      passed,
      createdAt: Date.now(),
    };
    await this.resultModel.create(result);
    log.info('eval completed', { runId, suiteId, overall, passed });
    return result;
  }

  async listResults(opts: { suiteId?: string; runId?: string; limit?: number } = {}): Promise<EvalResult[]> {
    const q: Record<string, unknown> = {};
    if (opts.suiteId) q.suiteId = opts.suiteId;
    if (opts.runId) q.runId = opts.runId;
    const limit = Math.min(Math.max(opts.limit ?? 100, 1), 500);
    const docs = await this.resultModel.find(q).sort({ createdAt: -1 }).limit(limit).lean<EvalResultDoc[]>().exec();
    return docs.map((d) => ({
      runId: d.runId,
      suiteId: d.suiteId,
      per_criterion: d.per_criterion,
      overall: d.overall,
      passed: d.passed,
      createdAt: d.createdAt,
    }));
  }
}
