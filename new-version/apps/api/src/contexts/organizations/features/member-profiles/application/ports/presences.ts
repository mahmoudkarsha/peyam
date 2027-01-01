/** Whether somebody is online, and else when they were seen last. */
export interface Presence {
  readonly isOnline: boolean;
  readonly lastSeenAt?: Date;
}

/** Who is connected. */
export abstract class Presences {
  /** In the order of the people. It never fails: while nobody knows it, everybody is offline. */
  abstract of(
    organizationId: string,
    userIds: readonly string[],
  ): Promise<readonly Presence[]>;
}
