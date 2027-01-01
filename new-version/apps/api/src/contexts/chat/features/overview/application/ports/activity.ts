/** How much is written in the organization of the transaction. */
export abstract class Activity {
  abstract since(
    from: Date,
  ): Promise<{ conversations: number; messages: number }>;
  abstract messagesSince(from: Date): Promise<number>;
}
