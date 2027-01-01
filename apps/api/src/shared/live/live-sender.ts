import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { type LiveMessage, roomOf } from "./live-message.js";
import { LiveRelay } from "./relay/live-relay.js";

/** Who doesn't get a message although it is for them. */
export interface LiveExceptions {
  /** On all their devices. */
  readonly exceptUserId?: string | undefined;
  /** On this one connection, when the message came from it. */
  readonly exceptConnectionId?: string | undefined;
  /** On this one device, when it did something over HTTP: all connections of its login. */
  readonly exceptSessionId?: string | undefined;
}

/**
 * Tells connected clients something, on whatever copy of the app they are. Each call is for one organization, and reaches nobody else.
 *
 * Call it after the transaction: a message about a change that is then undone can't be taken back. It never fails: what is sent here is
 * also saved somewhere, and who was away asks for it after connecting again.
 */
export abstract class LiveSender {
  /** To all devices of these people. */
  abstract toPeople(
    organizationId: string,
    userIds: readonly string[],
    message: LiveMessage,
    exceptions?: LiveExceptions,
  ): Promise<void>;

  /** To one connection, for what belongs to it alone: the signals of a call. Nothing happens when it is gone. */
  abstract toConnection(
    organizationId: string,
    connectionId: string,
    message: LiveMessage,
  ): Promise<void>;

  /** To everybody in the organization. */
  abstract toOrganization(
    organizationId: string,
    message: LiveMessage,
    exceptions?: LiveExceptions,
  ): Promise<void>;

  /** To everybody who is in the room of the conversation: `LiveConversations` says who that is. */
  abstract toConversation(
    organizationId: string,
    conversationId: string,
    message: LiveMessage,
    exceptions?: LiveExceptions,
  ): Promise<void>;
}

/** Sends through Redis, so that the clients of every copy get it. */
@Injectable()
export class RelayLiveSender extends LiveSender {
  constructor(
    private readonly relay: LiveRelay,
    private readonly uow: UnitOfWork,
  ) {
    super();
  }

  // oxlint-disable-next-line max-params -- the same as the others, for these people
  async toPeople(
    organizationId: string,
    userIds: readonly string[],
    message: LiveMessage,
    exceptions?: LiveExceptions,
  ): Promise<void> {
    const rooms = userIds.map((userId) =>
      roomOf.person({ organizationId, userId }),
    );
    await this.send(organizationId, rooms, message, exceptions);
  }

  async toConnection(
    organizationId: string,
    connectionId: string,
    message: LiveMessage,
  ): Promise<void> {
    const rooms = [roomOf.connection(organizationId, connectionId)];
    await this.send(organizationId, rooms, message);
  }

  async toOrganization(
    organizationId: string,
    message: LiveMessage,
    exceptions?: LiveExceptions,
  ): Promise<void> {
    const rooms = [roomOf.organization(organizationId)];
    await this.send(organizationId, rooms, message, exceptions);
  }

  async toConversation(
    organizationId: string,
    conversationId: string,
    message: LiveMessage,
    exceptions?: LiveExceptions,
  ): Promise<void> {
    const rooms = [roomOf.conversation(organizationId, conversationId)];
    await this.send(organizationId, rooms, message, exceptions);
  }

  // oxlint-disable-next-line max-params -- the same three as above, and who is left out
  private async send(
    organizationId: string,
    rooms: readonly string[],
    message: LiveMessage,
    exceptions: LiveExceptions = {},
  ): Promise<void> {
    if (this.uow.organizationId !== undefined)
      throw new Error(
        `Send ${message.type} after the transaction, and not inside it`,
      );
    const except = roomsOf(organizationId, exceptions);
    await this.relay.send({ organizationId, rooms, except }, message);
  }
}

function roomsOf(
  organizationId: string,
  {
    exceptUserId: userId,
    exceptConnectionId: connectionId,
    exceptSessionId: sessionId,
  }: LiveExceptions,
): string[] {
  return [
    ...(userId === undefined
      ? []
      : [roomOf.person({ organizationId, userId })]),
    ...(connectionId === undefined
      ? []
      : [roomOf.connection(organizationId, connectionId)]),
    ...(sessionId === undefined
      ? []
      : [roomOf.session(organizationId, sessionId)]),
  ];
}
