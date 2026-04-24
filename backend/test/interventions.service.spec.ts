import { Test } from '@nestjs/testing';
import { MongooseModule, getConnectionToken, getModelToken } from '@nestjs/mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Connection, Model } from 'mongoose';
import { InterventionDoc, InterventionSchema } from '../src/interventions/interventions.schema';
import { InterventionsService } from '../src/interventions/interventions.service';
import { RabbitMQCompatQueue } from '../src/queue/queue.service';

describe('InterventionsService', () => {
  let mongod: MongoMemoryServer;
  let service: InterventionsService;
  let connection: Connection;
  let interventionModel: Model<InterventionDoc>;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    const moduleRef = await Test.createTestingModule({
      imports: [
        MongooseModule.forRoot(mongod.getUri()),
        MongooseModule.forFeature([{ name: InterventionDoc.name, schema: InterventionSchema }]),
      ],
      providers: [InterventionsService, RabbitMQCompatQueue],
    }).compile();
    service = moduleRef.get(InterventionsService);
    connection = moduleRef.get<Connection>(getConnectionToken());
    interventionModel = moduleRef.get<Model<InterventionDoc>>(getModelToken(InterventionDoc.name));
  });

  afterAll(async () => {
    await connection.close();
    await mongod.stop();
  });

  beforeEach(async () => {
    await interventionModel.deleteMany({}).exec();
  });

  it('approve within timeout resolves with approved', async () => {
    const { id, decision } = await service.requestApproval('run-a', 'send-message', { text: 'hi' }, 500);
    setTimeout(() => {
      void service.approve(id, 'pratush');
    }, 10);
    await expect(decision).resolves.toBe('approved');
    const record = await service.get(id);
    expect(record?.status).toBe('approved');
    expect(record?.decidedBy).toBe('pratush');
  });

  it('reject within timeout resolves with rejected', async () => {
    const { id, decision } = await service.requestApproval('run-b', 'send-message', { text: 'hi' }, 500);
    setTimeout(() => {
      void service.reject(id, 'pratush');
    }, 10);
    await expect(decision).resolves.toBe('rejected');
    const record = await service.get(id);
    expect(record?.status).toBe('rejected');
  });

  it('no action within timeout rejects with timeout', async () => {
    const { id, decision } = await service.requestApproval('run-c', 'noop', {}, 50);
    await expect(decision).rejects.toThrow('timeout');
    // the status write fires alongside the promise rejection; wait for propagation
    await new Promise((resolve) => setTimeout(resolve, 40));
    const record = await service.get(id);
    expect(record?.status).toBe('timeout');
  });
});
