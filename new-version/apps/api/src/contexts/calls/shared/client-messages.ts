import type { Type } from "@nestjs/common";
import type { Permission } from "@peyam/authorization";
import type { MemberCaller } from "@/shared/authentication/caller.js";

/** How often a person may do something, over all their devices and both ways. */
export interface ClientLimit {
  readonly name: string;
  readonly count: number;
  readonly seconds: number;
}

/** One type of message that clients send. */
export interface ClientMessageKind<Body extends object> {
  readonly type: string;
  readonly needs: Permission;
  readonly body: Type<Body>;
  readonly limit: ClientLimit;
}

/** Who sent a message, and over which connection. */
export interface ClientSource {
  readonly caller: MemberCaller;
  readonly connectionId: string;
}

/** Hears what clients send, and when a connection is lost. Called in `onModuleInit`. */
export abstract class CallClientMessages {
  /** What `handle` gives back is the answer, next to `ok: true`. To refuse, it throws a `DomainError`. */
  abstract on<Body extends object>(
    kind: ClientMessageKind<Body>,
    handle: (body: Body, source: ClientSource) => Promise<object | undefined>,
  ): void;
  abstract whenLost(
    listener: (organizationId: string, connectionId: string) => Promise<void>,
  ): void;
  /**
   * Counts the same done over HTTP.
   *
   * @throws RateLimitedError when it is one too many.
   */
  abstract take(limit: ClientLimit, userId: string): Promise<void>;
}
