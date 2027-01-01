import type { Message, MessageKind } from "./message.js";

/**
 * This one message can't be sent, although the broker works: nobody takes it, or it is too large. It waits, and the ones
 * behind it go on. For everything else, all of them wait (ASYNC-FAIL-03).
 */
export class UndeliverableError extends Error {}

/** Delivers messages: over BullMQ, RabbitMQ or Kafka. Tests use one that keeps them in a list. */
export abstract class Broker {
  /** Resolves when the message is safe with the broker, and throws when that isn't known, or an UndeliverableError. */
  abstract publish(kind: MessageKind, message: Message): Promise<void>;

  /**
   * Gives each message to `receive`. When that throws, the message comes again later, and after too many tries it
   * goes to the app's failed messages (ASYNC-FAIL-01).
   */
  abstract subscribe(subscription: Subscription, receive: Receive): void;

  /** How many messages failed for good. More than none is an error in the log (ASYNC-FAIL-02). */
  abstract failedMessages(): Promise<number>;

  /** Tries the failed messages again, after the mistake was fixed. What fails again counts as failed again. */
  abstract retryFailed(): Promise<void>;

  /** Takes no new messages for now. Those that are being worked on go on. */
  abstract pause(): void;

  abstract resume(): void;

  /** Finishes the messages that are being worked on, and takes no new ones. */
  abstract close(): Promise<void>;
}

/** Does the work of one message, and throws when that didn't work. `attempt` is 1 for the first try. */
export type Receive = (message: Message, attempt: number) => Promise<void>;

export interface Subscription {
  kind: MessageKind;
  /** What the receiver does, without the app's name: `create-invoice`. Copies of the app share the work. */
  receiver: string;
  /** The full types it wants: `["api.order-placed"]`. */
  types: readonly string[];
  /** How many at the same time, in each copy of the app. */
  concurrency?: number;
  /**
   * How many of them may be of one organization, so that it never holds up the others (TENANT-08). Left out: half of
   * `concurrency`. Only BullMQ can do this.
   */
  perOrganization?: number;
  /** For work that is slow by design: after how long it is logged as slow (PROD-HEAVY-02c). */
  slowAfterSeconds?: number;
}
