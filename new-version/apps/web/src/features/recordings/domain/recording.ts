/** What can be done with a recording in its state. */
export interface RecordingActions {
  open: boolean;
  delete: boolean;
}

/** Only a ready one can be opened. One that is being made can't be deleted: the call still goes on. */
export function actionsFor(
  status: "RECORDING" | "READY" | "FAILED",
  mayDelete: boolean,
): RecordingActions {
  return {
    open: status === "READY",
    delete: mayDelete && status !== "RECORDING",
  };
}

/** How a state looks. The words beside it say it too. */
export const TONES = {
  RECORDING: "info",
  READY: "success",
  FAILED: "danger",
} as const;

/** The names that stand for a call: of the conversation, or of the people in it. */
export function namesOf(recording: {
  conversationName?: string;
  participants: readonly { name: string }[];
}): string[] {
  const { conversationName, participants } = recording;
  return conversationName === undefined
    ? participants.map(({ name }) => name)
    : [conversationName];
}
