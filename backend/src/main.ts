import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { createLogger } from './common/logger';

const log = createLogger('bootstrap');

async function bootstrap(): Promise<void> {
  const module = await AppModule.forRoot();
  const app = await NestFactory.create(module, { logger: false });
  app.enableCors({ origin: true, credentials: true });
  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port);
  log.info('listening', { port });
}

if (require.main === module) {
  bootstrap().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
