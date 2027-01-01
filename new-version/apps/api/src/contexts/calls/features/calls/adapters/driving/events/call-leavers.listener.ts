import { Injectable } from "@nestjs/common";
import {
  AccountBlocked,
  SessionsEnded,
} from "@/contexts/authentication/index.js";
import {
  ConversationDeleted,
  ConversationLeft,
} from "@/contexts/chat/index.js";
import {
  MemberLeft,
  OrganizationDeleted,
  OrganizationSuspended,
} from "@/contexts/organizations/index.js";
import { ListensTo } from "@/shared/events/listens-to.js";
import { CallLeavers } from "../../../application/call-leavers.service.js";

/** Who may no longer be in a call is out of it. What others write in the meantime can't undo that, and a second time changes nothing. */
@Injectable()
export class CallLeaversListener {
  constructor(private readonly leavers: CallLeavers) {}

  @ListensTo(MemberLeft)
  async memberLeft({ organizationId, userId }: MemberLeft): Promise<void> {
    await this.leavers.left(organizationId, userId);
  }

  @ListensTo(ConversationLeft)
  async conversationLeft({
    organizationId,
    conversationId,
    userId,
  }: ConversationLeft): Promise<void> {
    await this.leavers.leftConversation(organizationId, conversationId, userId);
  }

  @ListensTo(ConversationDeleted)
  async conversationDeleted({
    organizationId,
    conversationId,
  }: ConversationDeleted): Promise<void> {
    await this.leavers.conversationDeleted(organizationId, conversationId);
  }

  @ListensTo(SessionsEnded)
  async sessionsEnded({
    userIds,
    keptSessionId,
  }: SessionsEnded): Promise<void> {
    await this.leavers.signedOut(userIds, keptSessionId);
  }

  @ListensTo(AccountBlocked)
  async accountBlocked({ userId }: AccountBlocked): Promise<void> {
    await this.leavers.signedOut([userId]);
  }

  @ListensTo(OrganizationSuspended)
  async suspended({ organizationId }: OrganizationSuspended): Promise<void> {
    await this.leavers.organizationStopped(organizationId);
  }

  @ListensTo(OrganizationDeleted)
  async deleted({ organizationId }: OrganizationDeleted): Promise<void> {
    await this.leavers.organizationStopped(organizationId);
  }
}
