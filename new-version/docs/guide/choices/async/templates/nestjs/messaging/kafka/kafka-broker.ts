import {
  type Admin,
  Consumer,
  ListOffsetTimestamps,
  type Message as KafkaRecord,
  MessagesStreamFallbackModes,
  MessagesStreamModes,
  ProduceAcks,
  Producer,
  stringDeserializers,
  stringSerializers,
} from "@platformatic/kafka";
import { setTimeout as sleep } from "node:timers/promises";
import { Broker, type Receive, type Subscription, UndeliverableError } from "../broker.js";
import { Intake } from "../intake.js";
import type { Message, MessageKind } from "../message.js";

export interface KafkaOptions {
  /** `KAFKA_BROKERS`: `kafka:9092`, or several with commas. */
  brokers: string;
  /** `KAFKA_USERNAME`: the app's folder name. Its topics and groups start with it (ASYNC-KAFKA-02). */
  app: string;
  /** `KAFKA_PASSWORD` */
  password: string;
  /** Called for everything that goes wrong: a lost connection, or a handler that threw. */
  onError: (error: unknown) => void;
}

/** Pauses before the tries that keep the order. The next events of the same subject wait meanwhile. */
const QUICK_PAUSES_MS = [500, 2000];
/** Afterwards the message waits in `<app>.retry`, a minute before each try, and no longer stops the others. */
const RETRY_PAUSE_MS = 60_000;
const RETRIES = 20;
const RECONNECT_MS = 5000;
/** Kafka refuses more than 1 MB. A little is left for the headers. */
const MAX_BYTES = 1_000_000;
/** After a crash, the events of a copy wait this long before another copy gets them. */
const SESSION_MS = 15_000;

type Record = KafkaRecord<string, string, string, string>;
type KafkaConsumer = Consumer<string, string, string, string>;

/** Events over Kafka. Each app writes to its topic `<app>.events`, and each receiver remembers how far it has read. */
export class KafkaBroker extends Broker {
  private readonly app: string;
  private readonly onError: KafkaOptions["onError"];
  private readonly connection: ConstructorParameters<typeof Admin>[0];
  private readonly producer: Producer<string, string, string, string>;
  private readonly receivers = new Map<string, Receive>();
  private readonly consumers = new Set<KafkaConsumer>();
  private readonly intake = new Intake();
  private readonly stopping = new AbortController();
  private readonly loops: Promise<void>[] = [];

  constructor({ brokers, app, password, onError }: KafkaOptions) {
    super();
    this.app = app;
    this.onError = onError;
    this.connection = {
      clientId: app,
      bootstrapBrokers: brokers.split(","),
      sasl: { mechanism: "PLAIN", username: app, password },
    };
    this.producer = new Producer({
      ...this.connection,
      serializers: stringSerializers,
      acks: ProduceAcks.ALL,
      sendTimeout: 10_000,
    });
    // Without a listener, a lost connection would end the whole app.
    this.producer.on("error", onError);
  }

  async publish(kind: MessageKind, message: Message): Promise<void> {
    if (kind !== "event") throw new UndeliverableError("Kafka carries only events. Jobs need another async.jobs");
    const bytes = Buffer.byteLength(JSON.stringify(message));
    if (bytes > MAX_BYTES) throw new UndeliverableError(`${message.type} is too large for Kafka: ${bytes} bytes`);
    await this.send("events", message);
  }

  subscribe({ receiver, types, concurrency = 5, perOrganization }: Subscription, receive: Receive): void {
    if (perOrganization !== undefined) throw new Error("Only BullMQ can limit the jobs of one organization (TENANT-08)");
    // The first receiver also starts the one loop that tries again.
    if (this.receivers.size === 0) this.start(`${this.app}.retry`, [`${this.app}.retry`], 1, this.tryAgain);
    this.receivers.set(receiver, receive);
    // `api.order-placed` is in the topic of the app that sends it: `api.events`.
    const topics = [...new Set(types.map((type) => `${type.slice(0, type.indexOf("."))}.events`))];
    this.start(`${this.app}.${receiver}`, topics, concurrency, async ({ value }) => {
      const message = JSON.parse(value) as Message;
      if (types.includes(message.type)) await this.tryQuickly(receiver, message, receive);
    });
  }

  async failedMessages(): Promise<number> {
    const consumer = this.consumerOf(`${this.app}.failed`);
    try {
      const { from, end } = await this.failedRange(consumer);
      return Number(end - from);
    } finally {
      await consumer.close();
    }
  }

  /** Moves them to `<app>.retry`, where this app or a running copy of it does their work. */
  async retryFailed(): Promise<void> {
    const topic = `${this.app}.failed`;
    const consumer = this.consumerOf(topic);
    try {
      const { from, end } = await this.failedRange(consumer);
      if (from >= end) return;
      const stream = await consumer.consume({
        topics: [topic],
        mode: MessagesStreamModes.MANUAL,
        offsets: [{ topic, partition: 0, offset: from }],
        autocommit: false,
      });
      for await (const { value, headers, offset, commit } of stream) {
        await this.send("retry", JSON.parse(value) as Message, {
          receiver: headers.get("receiver") ?? "",
          tries: "0",
          due: "0",
        });
        await commit();
        if (offset + 1n >= end) break;
      }
    } finally {
      await consumer.close(true);
    }
  }

  pause(): void {
    this.intake.pause();
  }

  resume(): void {
    this.intake.resume();
  }

  async close(): Promise<void> {
    this.stopping.abort();
    this.intake.close();
    await Promise.all([...this.consumers].map((consumer) => consumer.close(true)));
    await Promise.all(this.loops);
    await this.producer.close();
  }

  /** Reads as long as the app runs. After a lost connection it goes on where it stopped. */
  private start(
    groupId: string,
    topics: string[],
    concurrency: number,
    handle: (record: Record) => Promise<void>,
  ): void {
    const run = async () => {
      while (!this.stopping.signal.aborted) {
        const consumer = this.consumerOf(groupId);
        this.consumers.add(consumer);
        try {
          const stream = await consumer.consume({
            topics,
            mode: MessagesStreamModes.COMMITTED,
            fallbackMode: MessagesStreamFallbackModes.EARLIEST,
            autocommit: false,
          });
          await stream.process(
            async (record) => {
              if (!(await this.intake.mayStart()))
                throw new Error("The app stops. The message comes again after the start");
              await handle(record);
            },
            { concurrency, ordering: "key" },
          );
        } catch (error) {
          if (!this.stopping.signal.aborted) this.onError(error);
        } finally {
          this.consumers.delete(consumer);
          await consumer.close(true).catch(() => undefined);
        }
        await this.wait(RECONNECT_MS);
      }
    };
    this.loops.push(run());
  }

  private async tryQuickly(receiver: string, message: Message, receive: Receive): Promise<void> {
    for (const [index, pause] of [...QUICK_PAUSES_MS, undefined].entries()) {
      try {
        await receive(message, index + 1);
        return;
      } catch (error) {
        this.onError(error);
        if (pause !== undefined) await this.wait(pause);
      }
    }
    await this.send("retry", message, { receiver, tries: "0", due: String(Date.now() + RETRY_PAUSE_MS) });
  }

  private readonly tryAgain = async ({ value, headers }: Record): Promise<void> => {
    const message = JSON.parse(value) as Message;
    const receiver = headers.get("receiver") ?? "";
    const tries = Number(headers.get("tries")) + 1;
    // All wait equally long, so the first in the topic is also the first whose time has come.
    await this.wait(Number(headers.get("due")) - Date.now());
    if (this.stopping.signal.aborted) throw new Error("The app stops. The message comes again after the start");
    try {
      const receive = this.receivers.get(receiver);
      if (receive === undefined) throw new Error(`Nothing is called ${receiver} any more`);
      await receive(message, QUICK_PAUSES_MS.length + 1 + tries);
    } catch (error) {
      this.onError(error);
      const due = String(Date.now() + RETRY_PAUSE_MS);
      await this.send(tries < RETRIES ? "retry" : "failed", message, { receiver, tries: String(tries), due });
    }
  };

  private async send(
    topic: "events" | "retry" | "failed",
    message: Message,
    headers: Readonly<{ [name: string]: string }> = {},
  ): Promise<void> {
    await this.producer.send({
      messages: [
        {
          topic: `${this.app}.${topic}`,
          // Everything about one order is in one partition, and so in its order.
          key: message.subject,
          value: JSON.stringify(message),
          headers: { "content-type": "application/cloudevents+json", ...headers },
        },
      ],
    });
  }

  private consumerOf(groupId: string): KafkaConsumer {
    const consumer = new Consumer({
      ...this.connection,
      groupId,
      deserializers: stringDeserializers,
      sessionTimeout: SESSION_MS,
    });
    consumer.on("error", this.onError);
    return consumer;
  }

  /** What is in the failed messages and wasn't moved yet. The topic has one partition. */
  private async failedRange(consumer: KafkaConsumer): Promise<{ from: bigint; end: bigint }> {
    const topic = `${this.app}.failed`;
    const at = async (timestamp: bigint) =>
      (await consumer.listOffsets({ topics: [topic], timestamp })).get(topic)?.[0] ?? 0n;
    const [first, end, committed] = await Promise.all([
      at(ListOffsetTimestamps.EARLIEST),
      at(ListOffsetTimestamps.LATEST),
      consumer.listCommittedOffsets({ topics: [{ topic, partitions: [0] }] }),
    ]);
    const done = committed.get(topic)?.[0] ?? -1n;
    return { from: done > first ? done : first, end };
  }

  private async wait(milliseconds: number): Promise<void> {
    if (milliseconds > 0) await sleep(milliseconds, undefined, { signal: this.stopping.signal }).catch(() => undefined);
  }
}
