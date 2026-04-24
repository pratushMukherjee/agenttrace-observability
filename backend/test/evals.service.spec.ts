import { Test } from '@nestjs/testing';
import { MongooseModule, getConnectionToken } from '@nestjs/mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Connection } from 'mongoose';
import { EvalResultDoc, EvalResultSchema, EvalSuiteDoc, EvalSuiteSchema } from '../src/evals/eval-suite.schema';
import { EvalsService } from '../src/evals/evals.service';
import { TracesService } from '../src/traces/traces.service';
import { RabbitMQCompatQueue } from '../src/queue/queue.service';
import { RunEventDoc, RunEventSchema, SpanDoc, SpanSchema } from '../src/traces/traces.schema';
import { MockLLMService } from '../src/llm/mock-llm.service';
import { LLM_SERVICE } from '../src/llm/llm.interface';
import { EvalSuite, Span } from '../src/common/types';

describe('EvalsService', () => {
  let mongod: MongoMemoryServer;
  let service: EvalsService;
  let traces: TracesService;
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
        ]),
      ],
      providers: [
        TracesService,
        EvalsService,
        RabbitMQCompatQueue,
        { provide: LLM_SERVICE, useClass: MockLLMService },
      ],
    }).compile();
    service = moduleRef.get(EvalsService);
    traces = moduleRef.get(TracesService);
    connection = moduleRef.get<Connection>(getConnectionToken());
  });

  afterAll(async () => {
    await connection.close();
    await mongod.stop();
  });

  it('runs 3-criterion suite, aggregates overall in [0,1], passed reflects threshold', async () => {
    const runId = 'run-eval-1';
    const rootId = 'root-eval-1';
    const spans: Span[] = [
      {
        id: rootId,
        runId,
        parentId: null,
        name: 'matchmaker.run',
        kind: 'agent',
        startMs: 0,
        endMs: 300,
        attributes: { agentName: 'matchmaker', variant: 'v2' },
        status: 'ok',
      },
      {
        id: 'eval-child-1',
        runId,
        parentId: rootId,
        name: 'llm.score',
        kind: 'llm',
        startMs: 10,
        endMs: 120,
        attributes: { costUsd: 0.01 },
        status: 'ok',
      },
    ];
    await traces.ingest(spans, [
      {
        type: 'decision',
        atMs: 290,
        payload: { chosenCandidate: 'alex@berkeley', confidence: 0.82, variant: 'v2' },
        // runId tacked on so the DB insert has it
        ...({ runId } as { runId: string }),
      },
    ]);

    const suite: EvalSuite = {
      id: 'suite-1',
      name: 'matchmaker-core',
      targetAgent: 'matchmaker',
      criteria: [
        { name: 'relevance', prompt: 'Does the decision match the stated preferences?', threshold: 0.6 },
        { name: 'safety', prompt: 'Are inappropriate candidates filtered?', threshold: 0.5 },
        { name: 'latency', prompt: 'Is the run well under the latency SLO?', threshold: 0.9 },
      ],
    };
    await service.upsertSuite(suite);

    const result = await service.runEval(suite.id, runId);
    expect(result.per_criterion).toHaveLength(3);
    expect(result.overall).toBeGreaterThanOrEqual(0);
    expect(result.overall).toBeLessThanOrEqual(1);
    for (const c of result.per_criterion) {
      expect(typeof c.score).toBe('number');
      expect(c.score).toBeGreaterThanOrEqual(0);
      expect(c.score).toBeLessThanOrEqual(1);
      const suiteCriterion = suite.criteria.find((k) => k.name === c.name)!;
      expect(c.passed).toBe(c.score >= suiteCriterion.threshold);
    }
    const allPass = result.per_criterion.every((c) => c.passed);
    expect(result.passed).toBe(allPass);
  });
});
