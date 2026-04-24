import { DynamicModule, Global, Module, OnModuleDestroy } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createLogger } from '../common/logger';

const log = createLogger('mongo');

/**
 * Holds a singleton in-memory Mongo server reference so we can tear it down at exit.
 */
class MemoryMongoRegistry {
  private static instance: MongoMemoryServer | null = null;

  static async getOrCreate(): Promise<MongoMemoryServer> {
    if (!this.instance) {
      this.instance = await MongoMemoryServer.create();
      log.info('started in-memory mongo', { uri: this.instance.getUri() });
    }
    return this.instance;
  }

  static async stop(): Promise<void> {
    if (this.instance) {
      await this.instance.stop();
      this.instance = null;
    }
  }
}

export async function getMongoUri(): Promise<string> {
  if (process.env.MONGODB_URI) {
    log.info('using external mongo', { uri: 'env:MONGODB_URI' });
    return process.env.MONGODB_URI;
  }
  const mem = await MemoryMongoRegistry.getOrCreate();
  return mem.getUri();
}

export async function stopMemoryMongo(): Promise<void> {
  await MemoryMongoRegistry.stop();
}

@Global()
@Module({})
export class MongoModule implements OnModuleDestroy {
  static async forRootAsync(): Promise<DynamicModule> {
    const uri = await getMongoUri();
    return {
      module: MongoModule,
      imports: [
        MongooseModule.forRoot(uri, {
          // keep options minimal and mongoose-8 compatible
          serverSelectionTimeoutMS: 5000,
        }),
      ],
      exports: [MongooseModule],
    };
  }

  async onModuleDestroy(): Promise<void> {
    await stopMemoryMongo();
  }
}
