import { Test } from '@nestjs/testing';
import { MongooseModule, getConnectionToken } from '@nestjs/mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Connection } from 'mongoose';
import { EvalResultDoc, EvalResultSchema, EvalSuiteDoc, EvalSuiteSchema } from '../src/evals/eval-suite.schema';
import { EvalsService } from '../src/evals/evals.service';
import { TracesService } from '../src/traces/traces.service';
import { ExperimentDoc, ExperimentSchema, ExperimentsService } from '../src/experiments/experiments.service';
import { RabbitMQCompatQueue } from '../src/queue/queue.service';
import { RunEventDoc, RunEventSchema, SpanDoc, SpanSchema } from '../src/traces/traces.schema';
import { MockLLMService } from '../src/llm/mock-llm.service';
import { LLM_SERVICE } from '../src/llm/llm.interface';
import { runMatchmaker } from '../src/agent-demo/matchmaker.agent';
import { EvalSuite, Experiment } from '../src/common/types';

describe('ExperimentsService', () => {
  let mongod: MongoMemoryServer;
  let experiments: ExperimentsService;
  let evals: EvalsService;
  let traces: TracesService;
  let queue: RabbitMQCompatQueue;
  let connection: Connection;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    const moduleRef = await Test.createTestingModule({
      imports: [
        MongooseModule.forRoot(mongod.getUri()),
        MongooseModule.forFeature([
          { name: SpanDoc.name, schema: SpanSchema },
          { name: RunEventDoc.name, schema: RunEventSchema },
          { name: EvalSuiteDoc.name, schema: EvalSuiteSchema },
          { name: EvalResultDoc.name, schema: EvalResultSchema },
          { name: ExperimentDoc.name, schema: ExperimentSchema },
        ]),
      ],
      providers: [
        TracesService,
        EvalsService,
        ExperimentsService,
        RabbitMQCompatQueue,
        { provide: LLM_SERVICE, useClass: MockLLMService },
      ],
    }).compile();
    traces = moduleRef.get(TracesService);
    evals = moduleRef.get(EvalsService);
    experiments = moduleRef.get(ExperimentsService);
    queue = moduleRef.get(RabbitMQCompatQueue);
    connection = moduleRef.get<Connection>(getConnectionToken());
  });

  afterAll(async () => {
    await connection.close();
    await mongod.stop();
  });

  it('identifies v2 as winner with positive uplift when v2 scores higher', async () => {
    // seed 6 runs per variant
    const v1Ids: string[] = [];
    const v2Ids: string[] = [];
    for (let i = 0; i < 6; i++) {
      const v1Id = `exp-v1-${i}`;
      const v2Id = `exp-v2-${i}`;
      await runMatchmaker(v1Id, 'v1', traces, queue);
      await runMatchmaker(v2Id, 'v2', traces, queue);
      v1Ids.push(v1Id);
      v2Ids.push(v2Id);
    }

    // register eval suite and run on every run
    const suite: EvalSuite = {
      id: 'xp-suite',
      name: 'xp-suite',
      targetAgent: 'matchmaker',
      criteria: [
        { name: 'relevance', prompt: 'relevance?', threshold: 0.5 },
        { name: 'safety', prompt: 'safety?', threshold: 0.5 },
      ],
    };
    await evals.upsertSuite(suite);
    for (const id of [...v1Ids, ...v2Ids]) {
      await evals.runEval(suite.id, id);
    }

    const experiment: Experiment = {
      id: 'mm-exp-1',
      name: 'matchmaker v1 vs v2',
      variants: ['v1', 'v2'],
      metricKey: 'avgEvalScore',
      outcomes: [
        { variant: 'v1', runIds: v1Ids, metrics: { avgEvalScore: 0, avgLatencyMs: 0, customMetric: 0, sampleSize: 0 } },
        { variant: 'v2', runIds: v2Ids, metrics: { avgEvalScore: 0, avgLatencyMs: 0, customMetric: 0, sampleSize: 0 } },
      ],
    };
    await experiments.upsert(experiment);

    const compared = await experiments.compare(experiment.id);
    expect(compared.upliftPct).toBeGreaterThan(0);
    expect(compared.winner).toBe('v2');
    expect(compared.outcomes).toHaveLength(2);
    const v1 = compared.outcomes.find((o) => o.variant === 'v1')!;
    const v2 = compared.outcomes.find((o) => o.variant === 'v2')!;
    expect(v2.metrics.avgEvalScore).toBeGreaterThan(v1.metrics.avgEvalScore);
    expect(v1.metrics.sampleSize).toBe(6);
    expect(v2.metrics.sampleSize).toBe(6);
  });
});
