/** Whether somebody is online, and else when they were seen last, if they ever were. */
export interface Presence {
  readonly userId: string;
  readonly isOnline: boolean;
  readonly lastSeenAt?: Date;
}

/** Who has the app open now, over all copies of the API. */
export abstract class PresenceBoard {
  /**
   * In the order of the people.
   *
   * @throws LiveUnavailableError when nobody can say it now.
   */
  abstract of(
    organizationId: string,
    userIds: readonly string[],
  ): Promise<Presence[]>;

  /** Forgets when the people of a removed organization were seen. Whether there was something. */
  abstract forget(organizationId: string): Promise<boolean>;
}
