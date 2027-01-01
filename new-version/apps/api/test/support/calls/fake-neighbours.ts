import { randomUUID } from "node:crypto";
import { validationPipe } from "@/shared/errors/validation.js";
import type { CallConversation } from "@/contexts/calls/features/neighbours/application/ports/call-conversations.js";
import {
  CallClientMessages,
  type ClientLimit,
  type ClientMessageKind,
  type ClientSource,
} from "@/contexts/calls/shared/client-messages.js";
import {
  CallClients,
  type ClientConnection,
  type ClientMessage,
  type Device,
} from "@/contexts/calls/features/neighbours/application/ports/call-clients.js";
import { CallConversations } from "@/contexts/calls/features/neighbours/application/ports/call-conversations.js";
import {
  type CallMessage,
  CallMessages,
} from "@/contexts/calls/features/neighbours/application/ports/call-messages.js";
import { CallPeople } from "@/contexts/calls/features/neighbours/application/ports/call-people.js";
import {
  CallPolicies,
  type CallPolicy,
} from "@/contexts/calls/features/neighbours/application/ports/call-policies.js";
import type { Person } from "@/contexts/calls/shared/person.js";

/** Conversations that a test makes. */
export class FakeConversations extends CallConversations {
  private readonly all = new Map<string, CallConversation>();

  add(
    type: CallConversation["type"],
    memberIds: readonly string[],
    adminIds: readonly string[] = [],
  ): string {
    const id = randomUUID();
    const name = type === "DIRECT" ? undefined : "Kitchen";
    this.all.set(id, { id, type, name, memberIds, adminIds });
    return id;
  }

  leave(id: string, userId: string): void {
    const found = this.all.get(id);
    if (found !== undefined)
      this.all.set(id, {
        ...found,
        memberIds: found.memberIds.filter((member) => member !== userId),
      });
  }

  delete(id: string): void {
    this.all.delete(id);
  }

  find(
    _organizationId: string,
    id: string,
    userId: string,
  ): Promise<CallConversation | undefined> {
    const found = this.all.get(id);
    return Promise.resolve(
      found?.memberIds.includes(userId) === true ? found : undefined,
    );
  }

  get(
    _organizationId: string,
    id: string,
  ): Promise<CallConversation | undefined> {
    return Promise.resolve(this.all.get(id));
  }

  membersOf(id: string): readonly string[] {
    return this.all.get(id)?.memberIds ?? [];
  }
}

/** The messages that calls left behind. */
export class FakeMessages extends CallMessages {
  readonly written = new Map<string, CallMessage>();
  readonly marked = new Set<string>();

  write(_organizationId: string, message: CallMessage): Promise<void> {
    if (!this.written.has(message.callId))
      this.written.set(message.callId, message);
    return Promise.resolve();
  }

  markRecorded(_organizationId: string, callId: string): Promise<void> {
    if (this.written.has(callId)) this.marked.add(callId);
    return Promise.resolve();
  }
}

/** Everybody is called Mia. */
export class FakePeople extends CallPeople {
  of(
    _organizationId: string,
    userIds: readonly string[],
  ): Promise<ReadonlyMap<string, Person>> {
    return Promise.resolve(
      new Map(userIds.map((userId) => [userId, { userId, name: "Mia Test" }])),
    );
  }
}

/** Everything is allowed, and nothing recorded, until a test says something else for an organization. */
export class FakePolicies extends CallPolicies {
  private readonly changed = new Map<string, Partial<CallPolicy>>();

  set(organizationId: string, policy: Partial<CallPolicy>): void {
    this.changed.set(organizationId, policy);
  }

  of(organizationId: string): Promise<CallPolicy> {
    return Promise.resolve({
      callsEnabled: true,
      videoEnabled: true,
      groupCallsEnabled: true,
      screenSharingEnabled: true,
      maxCallParticipants: 8,
      recordingEnabled: false,
      recordingRetentionDays: null,
      ...this.changed.get(organizationId),
    });
  }
}

/** What a client heard, and who it was. */
export interface Heard extends ClientMessage {
  /** Undefined for everybody in the organization. */
  readonly userIds?: readonly string[];
  readonly connectionId?: string;
  readonly except?: Device | undefined;
}

/** Notes what clients would hear. */
export class FakeClients extends CallClients {
  readonly heard: Heard[] = [];
  readonly closed = new Set<string>();

  constructor(private readonly conversations: FakeConversations) {
    super();
  }

  /** What this person heard, in order: on any of their devices. */
  typesFor(userId: string): string[] {
    return this.heardBy(userId).map(({ type }) => type);
  }

  heardBy(userId: string): Heard[] {
    return this.heard.filter(
      ({ userIds }) => userIds === undefined || userIds.includes(userId),
    );
  }

  /** The body of the last message of this type that they heard. */
  last(userId: string, type: string): Record<string, unknown> | undefined {
    return this.heardBy(userId).findLast((one) => one.type === type)?.body as
      Record<string, unknown> | undefined;
  }

  toPeople(
    _organizationId: string,
    userIds: readonly string[],
    message: ClientMessage,
    except?: Device,
  ): Promise<void> {
    this.heard.push({ ...message, userIds, except });
    return Promise.resolve();
  }

  toConversation(
    _organizationId: string,
    conversationId: string,
    message: ClientMessage,
  ): Promise<void> {
    const userIds = this.conversations.membersOf(conversationId);
    this.heard.push({ ...message, userIds });
    return Promise.resolve();
  }

  toOrganization(
    _organizationId: string,
    message: ClientMessage,
  ): Promise<void> {
    this.heard.push(message);
    return Promise.resolve();
  }

  toConnection(
    _organizationId: string,
    { userId, connectionId }: ClientConnection,
    message: ClientMessage,
  ): Promise<void> {
    this.heard.push({ ...message, userIds: [userId], connectionId });
    return Promise.resolve();
  }

  isOpen(
    _organizationId: string,
    { connectionId }: ClientConnection,
  ): Promise<boolean> {
    return Promise.resolve(!this.closed.has(connectionId));
  }
}

/** Lets a test send live messages: they are checked as the live connection checks them. */
export class FakeClientMessages extends CallClientMessages {
  readonly kinds = new Map<string, ClientMessageKind<object>>();
  private readonly handlers = new Map<
    string,
    (body: never, source: ClientSource) => Promise<object | undefined>
  >();
  private readonly listeners: ((
    organizationId: string,
    connectionId: string,
  ) => Promise<void>)[] = [];

  on<Body extends object>(
    kind: ClientMessageKind<Body>,
    handle: (body: Body, source: ClientSource) => Promise<object | undefined>,
  ): void {
    this.kinds.set(kind.type, kind);
    this.handlers.set(kind.type, handle);
  }

  whenLost(
    listener: (organizationId: string, connectionId: string) => Promise<void>,
  ): void {
    this.listeners.push(listener);
  }

  take(_limit: ClientLimit, _userId: string): Promise<void> {
    return Promise.resolve();
  }

  async send(
    type: string,
    body: object,
    source: ClientSource,
  ): Promise<object | undefined> {
    const kind = this.kinds.get(type);
    const handle = this.handlers.get(type);
    if (kind === undefined || handle === undefined)
      throw new Error(`Nobody hears ${type}`);
    const checked: unknown = await validationPipe.transform(body, {
      type: "body",
      metatype: kind.body,
    });
    return handle(checked as never, source);
  }

  async lose(organizationId: string, connectionId: string): Promise<void> {
    await Promise.all(
      this.listeners.map(async (listener) =>
        listener(organizationId, connectionId),
      ),
    );
  }
}
