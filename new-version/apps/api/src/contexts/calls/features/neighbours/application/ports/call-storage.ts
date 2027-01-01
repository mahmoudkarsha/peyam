/** How much an organization stores. Recordings count as files do. */
export abstract class CallStorage {
  /**
   * A recording is there, or is deleted when `bytes` is negative. Never refused: a full plan stops no call. Inside the transaction that saves
   * it.
   */
  abstract count(organizationId: string, bytes: number): Promise<void>;
}
