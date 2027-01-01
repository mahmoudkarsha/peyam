/** How many members there are. */
export abstract class MemberCrowd {
  /** Online counts as 0 when nobody can say it at the moment: the other numbers are still right. */
  abstract count(
    organizationId: string,
  ): Promise<{ all: number; online: number }>;
}
