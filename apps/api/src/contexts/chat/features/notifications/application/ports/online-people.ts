/** Who is connected now, and sees what happens without a notification. */
export abstract class OnlinePeople {
  /** @throws Error when nobody can say it now: the job comes again. */
  abstract offlineAmong(
    organizationId: string,
    userIds: readonly string[],
  ): Promise<string[]>;
}
