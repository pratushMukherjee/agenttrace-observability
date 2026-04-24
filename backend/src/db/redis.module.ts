import { Global, Module, Provider } from '@nestjs/common';
import IORedis, { Redis } from 'ioredis';
// ioredis-mock ships a drop-in Redis class
// eslint-disable-next-line @typescript-eslint/no-var-requires
import RedisMock = require('ioredis-mock');
import { createLogger } from '../common/logger';

export const REDIS_CLIENT = 'REDIS_CLIENT';

const log = createLogger('redis');

function makeClient(): Redis {
  const url = process.env.REDIS_URL;
  if (url && process.env.AGENTTRACE_USE_REAL_REDIS === '1') {
    log.info('using real redis', { url });
    return new IORedis(url);
  }
  log.info('using ioredis-mock');
  // ioredis-mock implements the Redis interface; we cast for type compatibility.
  return new RedisMock() as unknown as Redis;
}

const redisProvider: Provider = {
  provide: REDIS_CLIENT,
  useFactory: () => makeClient(),
};

@Global()
@Module({
  providers: [redisProvider],
  exports: [redisProvider],
})
export class RedisModule {}
