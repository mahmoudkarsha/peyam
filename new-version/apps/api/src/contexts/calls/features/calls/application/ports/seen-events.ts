/** Which events of the media server were worked on already. Every call is inside `runFor(organizationId, …)`. */
export abstract class SeenEvents {
  /** False when it was seen before. It is kept together with what the event changes. */
  abstract isNew(organizationId: string, key: string): Promise<boolean>;
  /** Returns how many. */
  abstract forget(before: Date, limit: number): Promise<number>;
}
