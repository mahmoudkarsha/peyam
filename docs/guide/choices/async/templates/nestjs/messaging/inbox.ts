import type { Broker, Subscription } from "./broker.js";
import type { Database } from "./database.js";
import { type JobWatch, NOT_WATCHED } from "./job-watch.js";
import type { Message, MessageKind } from "./message.js";

/** What carries jobs, and what carries events. */
export type Brokers = Readonly<Partial<Record<MessageKind, Broker | undefined>>>;

/**
 * Does the work of a message, usually by calling a use case. What that writes in `UnitOfWork.run()` is saved together with
 * the note that the message is done.
 */
export type Handler = (message: Message) => Promise<void>;

/**
 * Receives messages, and does the work of each only once, although some arrive twice (ASYNC-MSG-04).
 *
 * That holds for what is written in the database. A call to another system can't be undone with the transaction, so it
 * gets the message's `id` as its idempotency key.
 */
export class Inbox {
  private readonly database: Database;
  private readonly brokers: Brokers;
  private readonly watch: JobWatch;
  private readonly receives: boolean;

  /** @param receives False in a container that only answers requests, because another one does the work (ASYNC-RUN-01b). */
  constructor(database: Database, brokers: Brokers, watch: JobWatch = NOT_WATCHED, receives = true) {
    this.database = database;
    this.brokers = brokers;
    this.watch = watch;
    this.receives = receives;
  }

  subscribe(subscription: Subscription, handler: Handler): void {
    const broker = this.brokers[subscription.kind];
    if (broker === undefined) throw new Error(`Nothing carries ${subscription.kind}s: see async in project.yml`);
    if (!this.receives) return;
    const { receiver, slowAfterSeconds } = subscription;
    broker.subscribe(subscription, (message, attempt) =>
      this.watch.run(
        { name: receiver, id: message.id, attempt, sentAt: new Date(message.time), slowAfterSeconds },
        () => this.workOnce(receiver, message, handler),
      ),
    );
  }

  private async workOnce(receiver: string, message: Message, handler: Handler): Promise<void> {
    const work = async () => {
      const isNew = await this.database.query(
        `insert into inbox (receiver, message_id) values ($1, $2) on conflict do nothing returning message_id`,
        [receiver, message.id],
      );
      if (isNew.length > 0) await handler(message);
    };
    const { organizationid } = message;
    // Never in a transaction that was open when the connection to the broker was made.
    await this.database.outside(async () =>
      organizationid === undefined ? this.database.run(work) : this.database.runFor(organizationid, work),
    );
  }
}
