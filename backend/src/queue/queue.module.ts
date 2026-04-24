import { Global, Module } from '@nestjs/common';
import { RabbitMQCompatQueue } from './queue.service';

@Global()
@Module({
  providers: [RabbitMQCompatQueue],
  exports: [RabbitMQCompatQueue],
})
export class QueueModule {}
