import { setImmediate } from "node:timers/promises";
import { type AsyncMessage, Connection, type Consumer, ConsumerStatus, type Publisher } from "rabbitmq-client";
import { Broker, type Receive, type Subscription, UndeliverableError } from "../broker.js";
import { Intake } from "../intake.js";
import type { Message, MessageKind } from "../message.js";

export interface RabbitmqOptions {
  /** `BROKER_URL`: `amqp://api:<password>@rabbitmq:5672` */
  url: string;
  /** The app's folder name, which is also its login. */
  app: string;
  /** Called for everything that goes wrong: a lost connection, or a handler that threw. */
  onError: (error: unknown) => void;
}

const EXCHANGES: Readonly<Record<MessageKind, string>> = { event: "events", job: "jobs" };

/**
 * Messages over RabbitMQ. How often and when a message is tried again is set on the server, for all queues of the
 * app at once (ASYNC-RABBIT-03). It connects again by itself after a restart of the server.
 */
export class RabbitmqBroker extends Broker {
  private readonly app: string;
  private readonly onError: RabbitmqOptions["onError"];
  private readonly connection: Connection;
  private readonly publisher: Publisher;
  private readonly consumers: Consumer[] = [];
  private readonly intake = new Intake();
  /** What to do with a message, by queue. */
  private readonly receivers = new Map<string, Receive>();
  /** The IDs of jobs that RabbitMQ gave back, because no queue takes them. */
  private readonly returned = new Set<string>();

  constructor({ url, app, onError }: RabbitmqOptions) {
    super();
    this.app = app;
    this.onError = onError;
    this.connection = new Connection({ url, connectionName: app });
    this.connection.on("error", onError);
    this.publisher = this.connection.createPublisher({ confirm: true, maxAttempts: 2 });
    this.publisher.on("basic.return", ({ messageId }) => this.returned.add(messageId ?? ""));
  }

  async publish(kind: MessageKind, message: Message): Promise<void> {
    await this.publisher.send(
      {
        exchange: EXCHANGES[kind],
        routingKey: message.type,
        messageId: message.id,
        contentType: "application/cloudevents+json",
        durable: true,
        // An event may have no receivers. A job must have one, or it would be lost without a word.
        mandatory: kind === "job",
      },
      Buffer.from(JSON.stringify(message)),
    );
    // RabbitMQ gives a message back before it confirms it, but the library reports that one turn later.
    await setImmediate();
    if (this.returned.delete(message.id)) throw new UndeliverableError(`No queue takes the job ${message.type}`);
  }

  subscribe({ kind, receiver, types, concurrency = 5, perOrganization }: Subscription, receive: Receive): void {
    if (perOrganization !== undefined) throw new Error("Only BullMQ can limit the jobs of one organization (TENANT-08)");
    const queue = `${this.app}.${receiver}`;
    // A type that was taken out of the code still arrives, because RabbitMQ remembers what a queue wanted (ASYNC-RABBIT-07).
    const receiveWanted: Receive = async (message, attempt) => {
      if (types.includes(message.type)) await receive(message, attempt);
    };
    this.receivers.set(queue, receiveWanted);
    const consumer = this.connection.createConsumer(
      {
        queue,
        queueOptions: { durable: true, arguments: { "x-queue-type": "quorum" } },
        queueBindings: types.map((routingKey) => ({ exchange: EXCHANGES[kind], routingKey })),
        concurrency,
        qos: { prefetchCount: concurrency },
      },
      (message) => this.work(message, receiveWanted),
    );
    consumer.on("error", this.onError);
    this.consumers.push(consumer);
  }

  async failedMessages(): Promise<number> {
    const { messageCount } = await this.connection.queueDeclare({ queue: `${this.app}.failed`, passive: true });
    return messageCount;
  }

  /**
   * The app does this work itself, because the list has messages of all its queues, and each belongs to its own
   * receiver.
   */
  async retryFailed(): Promise<void> {
    const channel = await this.connection.acquire();
    const stillFailed: number[] = [];
    try {
      for (let left = await this.failedMessages(); left > 0; left -= 1) {
        const failed = await channel.basicGet({ queue: `${this.app}.failed` });
        if (failed === undefined) break;
        try {
          const receive = this.receivers.get(String(failed.headers?.["x-first-death-queue"]));
          if (receive === undefined) throw new Error(`Nothing receives ${failed.routingKey} any more`);
          await receive(messageIn(failed.body), 1);
          channel.basicAck({ deliveryTag: failed.deliveryTag });
        } catch (error) {
          this.onError(error);
          stillFailed.push(failed.deliveryTag);
        }
      }
      // Only now, or the same one would come again and again.
      for (const deliveryTag of stillFailed) channel.basicNack({ deliveryTag, requeue: true });
    } finally {
      await channel.close();
    }
  }

  pause(): void {
    this.intake.pause();
  }

  resume(): void {
    this.intake.resume();
  }

  async close(): Promise<void> {
    const closed = this.consumers.map((consumer) => consumer.close());
    this.intake.close();
    await Promise.all(closed);
    await this.publisher.close();
    await this.connection.close();
  }

  /** When it throws, the library gives the message back, and RabbitMQ waits before it sends it again. */
  private async work({ body, headers }: AsyncMessage, receive: Receive): Promise<ConsumerStatus> {
    // Nobody has tried it, so it goes back without being counted (ASYNC-RABBIT-03c).
    if (!(await this.intake.mayStart())) return ConsumerStatus.NACK;
    await receive(messageIn(body), Number(headers?.["x-delivery-count"] ?? 0) + 1);
    return ConsumerStatus.ACK;
  }
}

function messageIn(body: unknown): Message {
  return JSON.parse((body as Buffer).toString()) as Message;
}
