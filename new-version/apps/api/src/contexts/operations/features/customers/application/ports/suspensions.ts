/** Which organizations nobody may use. */
export abstract class Suspensions {
  /**
   * Outside a transaction: each organization is read in one of its own. In the answer are the suspended ones, and those that their owner
   * deleted and whose data waits for the removal.
   */
  abstract since(
    organizationIds: readonly string[],
  ): Promise<ReadonlyMap<string, Date>>;
}
