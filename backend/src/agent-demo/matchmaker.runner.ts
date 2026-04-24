import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { TracesService } from '../traces/traces.service';
import { RabbitMQCompatQueue } from '../queue/queue.service';
import { runMatchmaker } from './matchmaker.agent';
import { createLogger } from '../common/logger';

const log = createLogger('matchmaker.runner');

async function main(): Promise<void> {
  const module = await AppModule.forRoot();
  const app = await NestFactory.createApplicationContext(module, { logger: false });
  try {
    const traces = app.get(TracesService);
    const queue = app.get(RabbitMQCompatQueue);
    const count = Number(process.env.MATCHMAKER_COUNT ?? 20);
    log.info('starting matchmaker runs', { count });
    for (let i = 0; i < count; i++) {
      const variant: 'v1' | 'v2' = i % 2 === 0 ? 'v1' : 'v2';
      const runId = `mm-demo-${i}`;
      const result = await runMatchmaker(runId, variant, traces, queue);
      log.info('run completed', { runId: result.runId, variant: result.variant });
    }
  } finally {
    await app.close();
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
