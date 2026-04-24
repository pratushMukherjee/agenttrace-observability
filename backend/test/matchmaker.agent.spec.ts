import { Test } from '@nestjs/testing';
import { MongooseModule, getConnectionToken } from '@nestjs/mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Connection } from 'mongoose';
import { RunEventDoc, RunEventSchema, SpanDoc, SpanSchema } from '../src/traces/traces.schema';
import { TracesService } from '../src/traces/traces.service';
import { RabbitMQCompatQueue } from '../src/queue/queue.service';
import { runMatchmaker } from '../src/agent-demo/matchmaker.agent';

describe('MatchmakerAgent', () => {
  let mongod: MongoMemoryServer;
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
        ]),
      ],
      providers: [TracesService, RabbitMQCompatQueue],
    }).compile();
    traces = moduleRef.get(TracesService);
    queue = moduleRef.get(RabbitMQCompatQueue);
    connection = moduleRef.get<Connection>(getConnectionToken());
  });

  afterAll(async () => {
    await connection.close();
    await mongod.stop();
  });

  it('emits root agent span + >=2 LLM spans and publishes run.completed', async () => {
    const received: unknown[] = [];
    await queue.consume('run.completed', async (msg) => {
      received.push(msg.payload);
      await queue.ack(msg.deliveryTag);
    });

    const result = await runMatchmaker('mm-test-1', 'v2', traces, queue);
    expect(result.runId).toBe('mm-test-1');
    expect(result.variant).toBe('v2');
    expect(result.chosenCandidate).toMatch(/@/);
    expect(result.spans.some((s) => s.kind === 'agent' && s.parentId === null)).toBe(true);
    expect(result.spans.filter((s) => s.kind === 'llm').length).toBeGreaterThanOrEqual(2);

    // wait briefly for async queue delivery
    await new Promise((resolve) => setTimeout(resolve, 80));
    const runCompleted = received.some((p) => (p as { runId?: string }).runId === 'mm-test-1');
    expect(runCompleted).toBe(true);

    const persisted = await traces.getRun('mm-test-1');
    expect(persisted?.rootSpan?.kind).toBe('agent');
  });
});
