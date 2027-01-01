import type {
  PushPlatform,
  PushRegistration,
  PushTarget,
} from "../../domain/push-registration.js";

/** The login that a browser or a phone belongs to. */
export interface DeviceLogin {
  readonly userId: string;
  readonly sessionId: string;
}

/** Which browsers and phones get notifications. They belong to no organization. Every call is inside a transaction. */
export abstract class PushRegistrations {
  /**
   * Gives the address to this login, whoever had it before. A login has one browser or one phone, so an older address of it goes. The same
   * address keeps its ID.
   */
  abstract save(
    login: DeviceLogin,
    target: PushTarget,
  ): Promise<{ id: string; createdAt: Date }>;
  /** False when this person has none with this ID. */
  abstract remove(
    userId: string,
    id: string,
    kind: "BROWSER" | "PHONE",
  ): Promise<boolean>;
  /** Of each person, those that were used last. */
  abstract ofPeople(
    userIds: readonly string[],
    platforms: readonly PushPlatform[],
  ): Promise<PushRegistration[]>;
  abstract loginsOf(userIds: readonly string[]): Promise<DeviceLogin[]>;
  /** In the order of the sessions. */
  abstract loginsAfter(
    sessionId: string | undefined,
    limit: number,
  ): Promise<DeviceLogin[]>;
  abstract removeOfSessions(sessionIds: readonly string[]): Promise<void>;
  abstract removeAll(ids: readonly string[]): Promise<void>;
}
