/** What stays of a call in its conversation. */
export interface CallMessage {
  readonly callId: string;
  readonly conversationId: string;
  readonly startedByUserId: string;
  readonly video: boolean;
  /** `MISSED` when nobody answered. */
  readonly outcome: "COMPLETED" | "MISSED";
  readonly durationSeconds: number;
  /** Whether there is a recording of it. */
  readonly recorded: boolean;
  readonly endedAt: Date;
}

/** Writes the message of a call into its conversation: the area `chat` keeps it. No transaction is open. */
export abstract class CallMessages {
  /** One for each call: the second time nothing happens. The same when the conversation is gone. */
  abstract write(organizationId: string, message: CallMessage): Promise<void>;
  /** The recording is ready. Nothing happens when there is no such message. */
  abstract markRecorded(organizationId: string, callId: string): Promise<void>;
}
