import { Injectable, type Type } from "@nestjs/common";
import type { Permission } from "@newstarters/talk-authorization";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { ReadOnlyCheck } from "@/shared/authorization/read-only.js";
import { describeFailure } from "@/shared/errors/problem-details.filter.js";
import {
  ForbiddenError,
  ValidationFailedError,
} from "@/shared/errors/shared-errors.js";
import { validationPipe } from "@/shared/errors/validation.js";
import {
  actingAs,
  securityEvent,
} from "@/shared/security-events/security-events.js";
import { traced } from "@/shared/telemetry/traced.js";
import { LIVE_PATH } from "../live-message.js";
import { type LiveLimit, LiveLimits } from "./live-limits.js";

/** One type of message that clients send. */
export interface LiveMessageKind<Body extends object> {
  /** As in `contracts/asyncapi.yaml`: `TYPING_SEND`. */
  readonly type: string;
  readonly needs: Permission;
  /** What the message has to look like, with the rules of `class-validator`, like the body of a request. */
  readonly body: Type<Body>;
  readonly limit: LiveLimit;
}

/** Who sent a message. */
export interface LiveSource {
  readonly caller: MemberCaller;
  /** For what belongs to this one connection, such as a call. `LiveConnections.whenEnded` tells when it is gone. */
  readonly connectionId: string;
}

/** What the answer has besides `ok`. Nothing for a `DoneReply`. */
export type LiveReply = object | undefined;

/** What the sender hears. */
export type LiveAnswer =
  { readonly ok: true } | { readonly ok: false; readonly problem: object };

interface Registered {
  readonly kind: LiveMessageKind<object>;
  readonly handle: (body: object, source: LiveSource) => Promise<LiveReply>;
}

/** The types of messages that this app understands. Each feature adds its own. */
@Injectable()
export class LiveMessages {
  private readonly kinds = new Map<string, Registered>();

  constructor(
    private readonly limits: LiveLimits,
    private readonly plans: ReadOnlyCheck,
  ) {}

  /**
   * Called in `onModuleInit` of a driving adapter. `handle` throws a `DomainError` to refuse, as a controller does. No transaction is open.
   */
  on<Body extends object>(
    kind: LiveMessageKind<Body>,
    handle: (body: Body, source: LiveSource) => Promise<LiveReply>,
  ): void {
    if (this.kinds.has(kind.type))
      throw new Error(`Two features take ${kind.type}`);
    // The pipe has made a `Body` of it when `handle` is called.
    this.kinds.set(kind.type, { kind, handle } as unknown as Registered);
  }

  /** Never fails: what goes wrong is the answer. */
  async answer(
    type: string,
    body: unknown,
    source: LiveSource,
  ): Promise<LiveAnswer> {
    const registered = this.kinds.get(type);
    const { id: userId, organizationId } = source.caller;
    // A type that we don't know is a text of a stranger, and never logged.
    const name = registered === undefined ? "an unknown type" : type;
    return actingAs({ userId, organizationId }, async () => {
      try {
        const reply = await this.handled(registered, body, source);
        return { ...reply, ok: true };
      } catch (error) {
        if (error instanceof ForbiddenError)
          securityEvent("access_denied", { route: `${LIVE_PATH} ${name}` });
        return {
          ok: false,
          problem: describeFailure(error, LIVE_PATH, `the message ${name}`),
        };
      }
    });
  }

  private async handled(
    registered: Registered | undefined,
    body: unknown,
    source: LiveSource,
  ): Promise<LiveReply> {
    if (registered === undefined)
      throw new ValidationFailedError([{ field: "type", code: "NOT_ALLOWED" }]);
    const { kind, handle } = registered;
    const { caller } = source;
    if (!caller.permissions.includes(kind.needs)) throw new ForbiddenError();
    await this.limits.take(kind.limit, caller.id);
    await this.plans.refuseMessage(caller.organizationId, kind.type);
    if (typeof body !== "object" || body === null || Array.isArray(body))
      throw new ValidationFailedError([]);
    const checked = (await validationPipe.transform(body, {
      type: "body",
      metatype: kind.body,
    })) as object;
    return traced(`live.${kind.type}`, async () => handle(checked, source));
  }
}
