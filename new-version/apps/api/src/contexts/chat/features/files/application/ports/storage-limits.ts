/** What the plan of an organization allows. */
export abstract class StorageLimits {
  /** In bytes. Undefined when there is no limit. */
  abstract of(organizationId: string): Promise<number | undefined>;
}
