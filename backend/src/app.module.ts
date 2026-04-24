import { DynamicModule, Module } from '@nestjs/common';
import { MongoModule } from './db/mongo.module';
import { RedisModule } from './db/redis.module';
import { QueueModule } from './queue/queue.module';
import { LLMModule } from './llm/llm.module';
import { TracesModule } from './traces/traces.module';
import { EvalsModule } from './evals/evals.module';
import { ExperimentsModule } from './experiments/experiments.module';
import { InterventionsModule } from './interventions/interventions.module';

@Module({})
export class AppModule {
  static async forRoot(): Promise<DynamicModule> {
    const mongo = await MongoModule.forRootAsync();
    return {
      module: AppModule,
      imports: [
        mongo,
        RedisModule,
        QueueModule,
        LLMModule,
        TracesModule,
        EvalsModule,
        ExperimentsModule,
        InterventionsModule,
      ],
    };
  }
}
