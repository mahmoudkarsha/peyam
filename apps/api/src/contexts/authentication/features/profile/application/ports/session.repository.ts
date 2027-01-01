/** A login of somebody on one device. Never with its secret. */
export interface OwnSession {
  readonly id: string;
  /** Missing when the device didn't say. */
  readonly userAgent?: string;
  readonly ipAddress?: string;
  readonly createdAt: Date;
  /** When it was used last, to about a day. */
  readonly updatedAt: Date;
}

/** The sessions that the login library keeps. Every call is inside a transaction. */
export abstract class SessionRepository {
  /** Those that haven't ended, the one that was used last first. */
  abstract list(userId: string): Promise<OwnSession[]>;
  /** False when the person has no such session. */
  abstract end(userId: string, sessionId: string): Promise<boolean>;
  abstract endAllBut(userId: string, sessionId: string): Promise<void>;
  /** Deletes the sessions of everybody whose time is over, and the links and codes of the login that nobody can use any more. */
  abstract deleteEnded(): Promise<void>;
}
