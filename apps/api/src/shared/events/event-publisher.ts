/** Something that happened, as an object of a class: `new ProjectDeleted(projectId)`. It has only plain values, because it can travel as a job. */
export type DomainEvent = object;

/**
 * Tells other features and areas what happened (DES-HEX-06a). One port for the whole app, because it says nothing about any feature.
 *
 * The listener is in `adapters/driving/events/` of whoever wants to know, with `@ListensTo(TheEvent)`.
 */
export abstract class EventPublisher {
  /**
   * After the transaction: tells it now. A listener that fails is logged, and changes nothing for the others. The event is lost
   * when the app stops at that moment, so it is for what may be missed.
   */
  abstract publish(events: readonly DomainEvent[]): Promise<void>;

  /**
   * Inside the transaction: the event is saved with the change, and told soon after by a worker. Everything that the listeners write
   * is one transaction. When one of them fails, all of them get the event again (ASYNC-MSG-03).
   */
  abstract publishReliably(events: readonly DomainEvent[]): Promise<void>;
}
