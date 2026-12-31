import { type Broker, UndeliverableError } from "./broker.js";
import type { Database } from "./database.js";
import {
  createMessage,
  type Message,
  type MessageKind,
  type NewMessage,
} from "./message.js";

/** How many messages are sent in one transaction. */
const BATCH = 100;
/** A message that can't be sent waits a minute, then two, and at most this long (ASYNC-FAIL-03). */
const LONGEST_WAIT_MINUTES = 60;
/** After so many tries, somebody has to look at it. */
const TRIES_BEFORE_ALARM = 5;

/** Saves messages in the same transaction as the change they are about, and sends them afterwards (DATA-SCH-08). */
export class Outbox {
  private readonly app: string;
  private readonly database: Database;
  private readonly kinds: readonly MessageKind[];

  /** @param kinds - What this app has a broker for. */
  constructor(app: string, database: Database, kinds: readonly MessageKind[]) {
    this.app = app;
    this.database = database;
    this.kinds = kinds;
  }

  /**
   * Call it inside `UnitOfWork.run()`, next to the change. Outside, it throws.
   *
   * A message with `sendAt` can't be taken back: whoever receives it looks whether there is still something to do.
   */
  async add(message: NewMessage): Promise<void> {
    const { kind } = message;
    if (!this.kinds.includes(kind))
      throw new Error(
        `Nothing would send this ${kind}: see async in project.yml`,
      );
    const { id, time, type, subject, data } = createMessage(this.app, message);
    await this.database.query(
      `insert into outbox (id, kind, type, subject, organization_id, payload, created_at, try_at)
       values ($1, $2, $3, $4, $5, $6, $7, coalesce($8, now()))`,
      [
        id,
        kind,
        type,
        subject,
        this.database.organizationId ?? null,
        JSON.stringify(data),
        time,
        message.sendAt?.toISOString() ?? null,
      ],
    );
  }
}

interface OutboxRow {
  id: string;
  type: string;
  subject: string;
  organization_id: string | null;
  payload: unknown;
  created_at: Date | string;
}

/** What an {@link OutboxPublisher} sends, and where. */
export interface OutboxPublisherOptions {
  /** The app's folder name. */
  app: string;
  database: Database;
  kind: MessageKind;
  broker: Broker;
  onUndeliverable: (error: UndeliverableError, message: Message) => void;
}

/**
 * Sends one kind of message from the outbox, so that events that can't be sent don't hold up the jobs. A loop calls it all
 * the time. Several copies of the app may do so together: they take turns, and the messages keep their order.
 */
export class OutboxPublisher {
  private readonly app: string;
  private readonly database: Database;
  private readonly kind: MessageKind;
  private readonly broker: Broker;
  private readonly onUndeliverable: OutboxPublisherOptions["onUndeliverable"];

  constructor({
    app,
    database,
    kind,
    broker,
    onUndeliverable,
  }: OutboxPublisherOptions) {
    this.app = app;
    this.database = database;
    this.kind = kind;
    this.broker = broker;
    this.onUndeliverable = onUndeliverable;
  }

  /**
   * Sends the oldest messages, and returns how many. Those that were sent are noted, also when a later one fails. When the
   * app dies in the middle, they are sent again: the receivers notice that they had some already (Inbox).
   *
   * @throws When the broker can't be reached. The messages stay, in their order.
   */
  async publishNext(): Promise<number> {
    let sent = 0;
    let brokenBroker: { error: unknown } | undefined;
    await this.database.run(async () => {
      const rows = await this.database.query<OutboxRow>(
        `select id, type, subject, organization_id, payload, created_at from outbox
         where kind = $1 and processed_at is null and try_at <= now() order by created_at, id limit ${BATCH} for update`,
        [this.kind],
      );
      for (const row of rows) {
        try {
          if (await this.send(row)) sent += 1;
        } catch (error) {
          brokenBroker = { error };
          break;
        }
      }
    });
    if (brokenBroker !== undefined) throw brokenBroker.error;
    return sent;
  }

  /** How many messages have waited for so long that somebody has to look at them. */
  async stuck(): Promise<number> {
    const [row] = await this.database.run(async () =>
      this.database.query<{ count: string }>(
        `select count(*) as count from outbox where kind = $1 and processed_at is null and tries >= $2`,
        [this.kind, TRIES_BEFORE_ALARM],
      ),
    );
    return Number(row?.count);
  }

  /** @returns Whether it was sent. When only this message can't be, it waits, and the next one gets its turn. */
  private async send(row: OutboxRow): Promise<boolean> {
    const message = this.messageOf(row);
    try {
      await this.database.outside(async () =>
        this.broker.publish(this.kind, message),
      );
    } catch (error) {
      if (!(error instanceof UndeliverableError)) throw error;
      this.onUndeliverable(error, message);
      await this.database.query(
        `update outbox set tries = tries + 1, try_at = now() + least(tries + 1, ${LONGEST_WAIT_MINUTES}) * interval '1 minute'
         where id = $1`,
        [row.id],
      );
      return false;
    }
    await this.database.query(
      `update outbox set processed_at = now() where id = $1`,
      [row.id],
    );
    return true;
  }

  private messageOf(row: OutboxRow): Message {
    return {
      specversion: "1.0",
      id: row.id,
      type: row.type,
      source: `/${this.app}`,
      subject: row.subject,
      time: new Date(row.created_at).toISOString(),
      datacontenttype: "application/json",
      ...(row.organization_id === null
        ? {}
        : { organizationid: row.organization_id }),
      data: row.payload,
    };
  }
}
