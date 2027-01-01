/** What connected clients hear. */
export interface ClientMessage {
  /** As in `contracts/asyncapi.yaml`. */
  readonly type: string;
  readonly body: object;
}

/** One device of a person: the login of a request, or the live connection of a message. */
export interface Device {
  readonly sessionId?: string | undefined;
  readonly connectionId?: string | undefined;
}

/** One live connection of a person. */
export interface ClientConnection {
  readonly userId: string;
  readonly connectionId: string;
}

/** Tells connected clients something. After the transaction: it never fails, and can't be taken back. */
export abstract class CallClients {
  /** To all devices of these people, except this one. */
  abstract toPeople(
    organizationId: string,
    userIds: readonly string[],
    message: ClientMessage,
    except?: Device,
  ): Promise<void>;
  /** To everybody in the conversation. */
  abstract toConversation(
    organizationId: string,
    conversationId: string,
    message: ClientMessage,
  ): Promise<void>;
  /** To everybody in the organization. */
  abstract toOrganization(
    organizationId: string,
    message: ClientMessage,
  ): Promise<void>;
  /** To this one connection of somebody. */
  abstract toConnection(
    organizationId: string,
    connection: ClientConnection,
    message: ClientMessage,
  ): Promise<void>;
  /** Whether a connection is still open, on whatever copy of the app. True when nobody can say it now. */
  abstract isOpen(
    organizationId: string,
    connection: ClientConnection,
  ): Promise<boolean>;
}
