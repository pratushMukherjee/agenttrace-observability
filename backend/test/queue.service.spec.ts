import { RabbitMQCompatQueue } from '../src/queue/queue.service';

describe('RabbitMQCompatQueue', () => {
  let queue: RabbitMQCompatQueue;

  beforeEach(() => {
    queue = new RabbitMQCompatQueue();
    queue.redeliverAfterMs = 60; // fast test
  });

  afterEach(async () => {
    await queue.shutdown();
  });

  it('publish -> consume -> ack round trip delivers payload', async () => {
    const received: { tag: string; payload: unknown }[] = [];
    const done = new Promise<void>(async (resolve) => {
      await queue.consume<{ hello: string }>('topic.test', async (msg) => {
        received.push({ tag: msg.deliveryTag, payload: msg.payload });
        await queue.ack(msg.deliveryTag);
        resolve();
      });
      await queue.publish('topic.test', { hello: 'world' });
    });
    await done;
    expect(received).toHaveLength(1);
    expect((received[0].payload as { hello: string }).hello).toBe('world');
    expect(queue.stats().pending).toBe(0);
  });

  it('unacked message is redelivered after redeliverAfterMs', async () => {
    const deliveries: number[] = [];
    const settled = new Promise<void>((resolve) => {
      let count = 0;
      queue
        .consume('topic.retry', async (msg) => {
          count += 1;
          deliveries.push(msg.redeliveryCount);
          if (count >= 2) {
            await queue.ack(msg.deliveryTag);
            resolve();
          }
          // first delivery: do not ack -> auto-requeue via nack on timer
        })
        .catch((err) => {
          throw err;
        });
    });
    await queue.publish('topic.retry', { n: 1 });
    await settled;
    expect(deliveries[0]).toBe(0);
    expect(deliveries[1]).toBeGreaterThanOrEqual(1);
  });
});
