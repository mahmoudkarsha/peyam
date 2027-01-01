/** Where clients connect (`contracts/asyncapi.yaml`). */
export const LIVE_PATH = "/v1/live";

/** A message to clients, as `contracts/asyncapi.yaml` describes it. The type is the name of the event, and not in the body. */
export interface LiveMessage {
  /** `PRESENCE_CHANGED`. */
  readonly type: string;
  /** Only plain values: a `Date` becomes a text. */
  readonly body: object;
}

/** Why the server ends a connection. */
export type EndReason =
  | "SIGNED_OUT"
  | "SIGNED_IN_ELSEWHERE"
  | "SIGNED_OUT_BY_ADMIN"
  | "ACCOUNT_BLOCKED"
  | "MEMBERSHIP_ENDED"
  | "ORGANIZATION_CHANGED"
  | "ORGANIZATION_SUSPENDED"
  | "SECOND_STEP_REQUIRED"
  | "TOO_MANY_MESSAGES"
  | "SERVER_STOPPING";

/** A person in one organization. The same person in another one is somebody else here. */
export interface LivePerson {
  readonly organizationId: string;
  readonly userId: string;
}

/**
 * The rooms of Socket.IO. Every name begins with the organization, also the one of a person: so a wrong ID finds an empty room, and never
 * somebody of another organization.
 */
export const roomOf = {
  organization: (organizationId: string) => organizationId,
  person: ({ organizationId, userId }: LivePerson) =>
    `${organizationId}/person/${userId}`,
  conversation: (organizationId: string, conversationId: string) =>
    `${organizationId}/conversation/${conversationId}`,
  /** One connection, and all those of one login: a browser has one for each tab. */
  connection: (organizationId: string, connectionId: string) =>
    `${organizationId}/connection/${connectionId}`,
  session: (organizationId: string, sessionId: string) =>
    `${organizationId}/session/${sessionId}`,
};
