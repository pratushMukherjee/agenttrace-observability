import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { createLogger } from '../common/logger';
import { DeliveredMessage, MessageHandler, QueueClient } from './rabbit-compat';

interface PendingMessage<T = unknown> {
  deliveryTag: string;
  topic: string;
  payload: T;
  subscriptionId: string;
  handler: MessageHandler<T>;
  redeliveryCount: number;
  timer: NodeJS.Timeout | null;
}

interface Subscription {
  id: string;
  topic: string;
  handler: MessageHandler<unknown>;
}

const log = createLogger('queue');

/**
 * RabbitMQCompatQueue — in-process pub/sub with delivery tags, ack/nack, and
 * configurable redelivery timers. API surface mirrors what we'd use against
 * amqplib in production.
 */
@Injectable()
export class RabbitMQCompatQueue implements QueueClient, OnModuleDestroy {
  private readonly subscriptions = new Map<string, Subscription[]>();
  private readonly pending = new Map<string, PendingMessage<unknown>>();
  private redeliveredCount = 0;
  private shuttingDown = false;

  /** Default redelivery window when a message is unacked. */
  redeliverAfterMs = 250;
  /** Max redelivery attempts before dropping. */
  maxRedeliveries = 3;

  async publish<T>(topic: string, payload: T): Promise<string> {
    if (this.shuttingDown) throw new Error('queue is shutting down');
    const subs = this.subscriptions.get(topic) ?? [];
    const deliveryTag = randomUUID();
    if (subs.length === 0) {
      // message is dropped; log and return. In real RabbitMQ this would land
      // on an exchange and we'd persist until a consumer arrives. For tests
      // this keeps behavior predictable.
      log.debug('publish with no subscribers', { topic, deliveryTag });
      return deliveryTag;
    }
    // fan out to each subscriber
    for (const sub of subs) {
      await this.deliver(sub, topic, payload, deliveryTag, 0);
    }
    return deliveryTag;
  }

  async consume<T>(topic: string, handler: MessageHandler<T>): Promise<string> {
    const subscriptionId = randomUUID();
    const entry: Subscription = {
      id: subscriptionId,
      topic,
      handler: handler as MessageHandler<unknown>,
    };
    const list = this.subscriptions.get(topic) ?? [];
    list.push(entry);
    this.subscriptions.set(topic, list);
    log.debug('subscription added', { topic, subscriptionId });
    return subscriptionId;
  }

  async ack(deliveryTag: string): Promise<void> {
    const msg = this.pending.get(deliveryTag);
    if (!msg) return;
    if (msg.timer) clearTimeout(msg.timer);
    this.pending.delete(deliveryTag);
  }

  async nack(deliveryTag: string, requeue = true): Promise<void> {
    const msg = this.pending.get(deliveryTag);
    if (!msg) return;
    if (msg.timer) clearTimeout(msg.timer);
    this.pending.delete(deliveryTag);
    if (!requeue) return;
    if (msg.redeliveryCount + 1 > this.maxRedeliveries) {
      log.warn('dropping after max redeliveries', { topic: msg.topic });
      return;
    }
    // re-attempt via same subscription
    const subs = this.subscriptions.get(msg.topic) ?? [];
    const sub = subs.find((s) => s.id === msg.subscriptionId);
    if (!sub) return;
    this.redeliveredCount += 1;
    await this.deliver(sub, msg.topic, msg.payload, deliveryTag, msg.redeliveryCount + 1);
  }

  async unsubscribe(subscriptionId: string): Promise<void> {
    for (const [topic, subs] of this.subscriptions) {
      const next = subs.filter((s) => s.id !== subscriptionId);
      if (next.length === 0) this.subscriptions.delete(topic);
      else this.subscriptions.set(topic, next);
    }
  }

  stats() {
    return {
      topics: this.subscriptions.size,
      pending: this.pending.size,
      redelivered: this.redeliveredCount,
    };
  }

  async shutdown(): Promise<void> {
    this.shuttingDown = true;
    for (const msg of this.pending.values()) {
      if (msg.timer) clearTimeout(msg.timer);
    }
    this.pending.clear();
    this.subscriptions.clear();
  }

  async onModuleDestroy(): Promise<void> {
    await this.shutdown();
  }

  private async deliver(
    sub: Subscription,
    topic: string,
    payload: unknown,
    deliveryTag: string,
    redeliveryCount: number,
  ): Promise<void> {
    const message: DeliveredMessage = {
      topic,
      payload,
      deliveryTag,
      deliveredAt: Date.now(),
      redeliveryCount,
    };
    const pending: PendingMessage = {
      deliveryTag,
      topic,
      payload,
      subscriptionId: sub.id,
      handler: sub.handler,
      redeliveryCount,
      timer: null,
    };
    // If the consumer never acks inside the window, schedule redelivery.
    pending.timer = setTimeout(() => {
      // fire-and-forget nack with requeue; if still pending it requeues.
      if (this.pending.has(deliveryTag)) {
        void this.nack(deliveryTag, true);
      }
    }, this.redeliverAfterMs);
    // mark unref so tests don't hang on timers
    if (pending.timer && typeof pending.timer.unref === 'function') pending.timer.unref();
    this.pending.set(deliveryTag, pending);
    // Invoke handler async to mimic broker delivery.
    setImmediate(() => {
      Promise.resolve()
        .then(() => sub.handler(message))
        .catch((err) => {
          log.error('consumer handler threw', { topic, err: (err as Error).message });
          // auto-nack on throw
          void this.nack(deliveryTag, true);
        });
    });
  }
}
