/**
 * amqplib-compatible interface surface for our in-process queue.
 * Exposes publish / consume / ack / nack so call sites can migrate to real
 * RabbitMQ later by swapping the implementation.
 */

export interface DeliveredMessage<T = unknown> {
  topic: string;
  payload: T;
  deliveryTag: string;
  deliveredAt: number;
  redeliveryCount: number;
}

export type MessageHandler<T = unknown> = (msg: DeliveredMessage<T>) => void | Promise<void>;

export interface QueueClient {
  publish<T>(topic: string, payload: T): Promise<string>;
  consume<T>(topic: string, handler: MessageHandler<T>): Promise<string>;
  ack(deliveryTag: string): Promise<void>;
  nack(deliveryTag: string, requeue?: boolean): Promise<void>;
  unsubscribe(subscriptionId: string): Promise<void>;
  stats(): { topics: number; pending: number; redelivered: number };
  shutdown(): Promise<void>;
}
