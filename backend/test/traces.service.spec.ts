import { Test } from '@nestjs/testing';
import { MongooseModule, getConnectionToken, getModelToken } from '@nestjs/mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Connection, Model } from 'mongoose';
import { RunEventDoc, RunEventSchema, SpanDoc, SpanSchema } from '../src/traces/traces.schema';
import { TracesService } from '../src/traces/traces.service';
import { RabbitMQCompatQueue } from '../src/queue/queue.service';
import { Span } from '../src/common/types';

describe('TracesService', () => {
  let mongod: MongoMemoryServer;
  let service: TracesService;
  let queue: RabbitMQCompatQueue;
  let connection: Connection;
  let spanModel: Model<SpanDoc>;
  let eventModel: Model<RunEventDoc>;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    const moduleRef = await Test.createTestingModule({
      imports: [
        MongooseModule.forRoot(mongod.getUri()),
        MongooseModule.forFeature([
          { name: SpanDoc.name, schema: SpanSchema },
          { name: RunEventDoc.name, schema: RunEventSchema },
        ]),
      ],
      providers: [TracesService, RabbitMQCompatQueue],
    }).compile();
    service = moduleRef.get(TracesService);
    queue = moduleRef.get(RabbitMQCompatQueue);
    connection = moduleRef.get<Connection>(getConnectionToken());
    spanModel = moduleRef.get<Model<SpanDoc>>(getModelToken(SpanDoc.name));
    eventModel = moduleRef.get<Model<RunEventDoc>>(getModelToken(RunEventDoc.name));
  });

  afterAll(async () => {
    await connection.close();
    await mongod.stop();
  });

  beforeEach(async () => {
    await spanModel.deleteMany({}).exec();
    await eventModel.deleteMany({}).exec();
  });

  it('ingests 5 spans (unordered, LLM-child), assembles tree with root + 2 children', async () => {
    const runId = 'run-1';
    const rootId = 'root-1';
    const llmId = 'llm-1';
    const toolId = 'tool-1';
    const llmChildId = 'llm-child-1';
    const httpId = 'http-1';

    const spans: Span[] = [
      {
        id: llmChildId,
        runId,
        parentId: llmId,
        name: 'llm.retry',
        kind: 'llm',
        startMs: 120,
        endMs: 160,
        attributes: {},
        status: 'ok',
      },
      {
        id: toolId,
        runId,
        parentId: rootId,
        name: 'tool.search',
        kind: 'tool',
        startMs: 80,
        endMs: 110,
        attributes: {},
        status: 'ok',
      },
      {
        id: httpId,
        runId,
        parentId: llmId,
        name: 'http.outbound',
        kind: 'http',
        startMs: 135,
        endMs: 155,
        attributes: {},
        status: 'ok',
      },
      {
        id: llmId,
        runId,
        parentId: rootId,
        name: 'llm.score',
        kind: 'llm',
        startMs: 100,
        endMs: 180,
        attributes: {},
        status: 'ok',
      },
      {
        id: rootId,
        runId,
        parentId: null,
        name: 'matchmaker.run',
        kind: 'agent',
        startMs: 50,
        endMs: 200,
        attributes: { agentName: 'matchmaker', variant: 'v1' },
        status: 'ok',
      },
    ];

    // publish runCompleted listener to ensure hooking works
    const received: unknown[] = [];
    await queue.consume('run.completed', async (msg) => {
      received.push(msg.payload);
      await queue.ack(msg.deliveryTag);
    });

    await service.ingest(spans, []);

    const run = await service.getRun(runId);
    expect(run).not.toBeNull();
    if (!run) return;
    expect(run.rootSpan).not.toBeNull();
    expect(run.rootSpan?.id).toBe(rootId);
    expect(run.rootSpan?.children).toHaveLength(2);
    const childIds = (run.rootSpan?.children ?? []).map((c) => c.id).sort();
    expect(childIds).toEqual([toolId, llmId].sort());
    const llmNode = run.rootSpan?.children.find((c) => c.id === llmId);
    expect(llmNode?.children).toHaveLength(2);
    const grandIds = (llmNode?.children ?? []).map((c) => c.id).sort();
    expect(grandIds).toEqual([httpId, llmChildId].sort());
    expect(run.agentName).toBe('matchmaker');
    expect(run.variant).toBe('v1');
    // at least one run.completed event should have been published
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(received.length).toBeGreaterThanOrEqual(1);
    expect((received[0] as { runId: string }).runId).toBe(runId);
  });
});
