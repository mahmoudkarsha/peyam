/**
 * The jobs about calls. The subject is the ID of the call. They are the clock of a call: they are in the database with it, so none is lost
 * with a copy of the app.
 */
export const CallJob = {
  /** A call of which nobody heard yet is dropped. */
  DROP: "drop-call",
  /** It rang for 45 seconds. */
  STOP_RINGING: "stop-ringing",
  /** It went on for 4 hours. */
  END_LONG: "end-long-call",
  /** Looks whether everybody is still there, once a minute. */
  WATCH: "watch-call",
  /** Writes what stays in the conversation. */
  WRITE_MESSAGE: "write-call-message",
  /** Stops the recorder and closes the room. */
  CLOSE: "close-call",
  /** Says who is in it now, a second after the last time. */
  TELL_PEOPLE: "tell-call-people",
  /** Ends the connection of somebody to the media server. */
  TAKE_OUT: "take-out-of-room",
  /** The screen of somebody makes place for another one. */
  STOP_SCREEN: "stop-screen",
} as const;

/** What the job `watch-call` has to know. */
export interface WatchData {
  /** Counted in the row of the call, so that two jobs never become two rows of jobs. */
  readonly round: number;
}

/** Whom a job is about. */
export interface PersonData {
  readonly userId: string;
}
