import { Injectable } from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  type CallConversation,
  CallConversations,
} from "../../neighbours/index.js";
import { CallNotFoundError } from "../domain/call.errors.js";
import type { Call } from "../domain/call.js";
import { type CallView, CallViews } from "./call-views.js";
import { CallRepository } from "./ports/call.repository.js";

/** Which calls somebody wants to see. */
export interface CallQuery {
  readonly myState?: CallView["myState"] | undefined;
  /** The last one of the page before. */
  readonly after?: string | undefined;
  readonly limit: number;
}

/** A call, and the conversation that it is in. */
export interface SeenCall {
  readonly call: Call;
  readonly conversation: CallConversation;
}

/** Shows calls to those who are in their conversations. For everybody else there are none. */
@Injectable()
export class CallReader {
  constructor(
    private readonly calls: CallRepository,
    private readonly conversations: CallConversations,
    private readonly views: CallViews,
    private readonly uow: UnitOfWork,
  ) {}

  /** The newest first, and one more than the limit when there is a next page. */
  async list(
    { organizationId, id: userId }: MemberCaller,
    { myState, after, limit }: CallQuery,
  ): Promise<CallView[]> {
    const goingOn = await this.uow.runFor(organizationId, async () =>
      this.calls.goingOn(),
    );
    const views: CallView[] = [];
    for (const call of goingOn) {
      if (views.length > limit) break;
      const { id, conversationId } = call.state;
      const isWanted =
        (after === undefined || id < after) &&
        (myState === undefined || call.stateFor(userId) === myState);
      const conversation = isWanted
        ? // oxlint-disable-next-line no-await-in-loop -- it stops as soon as the page is full
          await this.conversations.find(organizationId, conversationId, userId)
        : undefined;
      if (conversation !== undefined)
        // oxlint-disable-next-line no-await-in-loop
        views.push(await this.views.view(call, conversation, userId));
    }
    return views;
  }

  /** @throws CallNotFoundError */
  async get(caller: MemberCaller, callId: string): Promise<CallView> {
    const { call, conversation } = await this.see(caller, callId);
    return this.views.view(call, conversation, caller.id);
  }

  /**
   * A call that goes on, for somebody who is in its conversation.
   *
   * @throws CallNotFoundError for everybody else, and while nobody has heard of it.
   */
  async see(
    { organizationId, id: userId }: MemberCaller,
    callId: string,
  ): Promise<SeenCall> {
    const call = await this.uow.runFor(organizationId, async () =>
      this.calls.find(callId),
    );
    if (call === undefined || call.isOver || call.state.status === "PREPARED")
      throw new CallNotFoundError();
    const conversation = await this.conversations.find(
      organizationId,
      call.state.conversationId,
      userId,
    );
    if (conversation === undefined) throw new CallNotFoundError();
    return { call, conversation };
  }
}
