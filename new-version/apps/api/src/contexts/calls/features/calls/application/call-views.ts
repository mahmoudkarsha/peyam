import { Injectable } from "@nestjs/common";
import type { CallRoute } from "../../../shared/call-route.js";
import type { Person } from "../../../shared/person.js";
import { personOf } from "../../../shared/person-of.js";
import type { RoomAccess } from "../../media-server/index.js";
import { type CallConversation, CallPeople } from "../../neighbours/index.js";
import type { Call } from "../domain/call.js";
import { CallMemory } from "./ports/call-memory.js";

/** `Call` in the contract. */
export interface CallView {
  readonly id: string;
  readonly conversationId: string;
  readonly conversationName?: string | undefined;
  readonly route: CallRoute;
  readonly status: "RINGING" | "ONGOING";
  readonly myState: "NONE" | "RINGING" | "JOINED";
  readonly video: boolean;
  readonly recorded: boolean;
  readonly startedBy: Person;
  readonly participants: readonly Person[];
  readonly screenSharedByUserId?: string | undefined;
  readonly offer?: string | undefined;
  readonly startedAt: string;
}

/** `CallConnection` in the contract. */
export interface CallConnection {
  readonly callId: string;
  readonly conversationId: string;
  readonly route: CallRoute;
  readonly video: boolean;
  readonly recorded: boolean;
  readonly mediaServer?:
    | {
        readonly url: string;
        readonly token: string;
        readonly expiresAt: string;
      }
    | undefined;
}

/** How somebody gets into a call. */
export function connectionTo(
  { state }: Call,
  access?: RoomAccess,
): CallConnection {
  const { id: callId, conversationId, route, video, recorded } = state;
  return {
    callId,
    conversationId,
    route,
    video,
    recorded,
    mediaServer:
      access === undefined
        ? undefined
        : {
            url: access.url,
            token: access.token,
            expiresAt: access.expiresAt.toISOString(),
          },
  };
}

/** Writes calls as people see them. */
@Injectable()
export class CallViews {
  constructor(
    private readonly people: CallPeople,
    private readonly memory: CallMemory,
  ) {}

  /** Who is in it now, in the order in which they came. */
  async participants({ state, joined }: Call): Promise<Person[]> {
    const ids = joined.map(({ userId }) => userId);
    const people = await this.people.of(state.organizationId, ids);
    return ids.map((id) => personOf(people, id));
  }

  /**
   * For somebody who may see it: whoever asks has checked that.
   *
   * @param userId - Missing for the many who only see that there is one.
   */
  async view(
    call: Call,
    { name }: Pick<CallConversation, "name">,
    userId?: string,
  ): Promise<CallView> {
    const { state, joined } = call;
    const ids = joined.map((person) => person.userId);
    const people = await this.people.of(state.organizationId, [
      state.startedBy,
      ...ids,
    ]);
    const myState = userId === undefined ? "NONE" : call.stateFor(userId);
    return {
      id: state.id,
      conversationId: state.conversationId,
      conversationName: state.conversationType === "GROUP" ? name : undefined,
      route: state.route,
      status: state.status === "ONGOING" ? "ONGOING" : "RINGING",
      myState,
      video: state.video,
      recorded: state.recorded,
      startedBy: personOf(people, state.startedBy),
      participants: ids.map((id) => personOf(people, id)),
      screenSharedByUserId: state.screenSharedBy,
      offer:
        state.route === "DIRECT" && myState === "RINGING"
          ? await this.memory.offerOf(state.id)
          : undefined,
      startedAt: state.startedAt.toISOString(),
    };
  }
}
