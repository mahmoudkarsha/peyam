import { Injectable, Logger } from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { ValidationFailedError } from "@/shared/errors/shared-errors.js";
import { ChatLive } from "../../../shared/chat-live.js";

import {
  ConversationAccess,
  type ConversationMember,
  hasManyMembers,
  type Membership,
} from "../../conversations/index.js";
import { lowestOfOthers } from "../domain/lowest-of-others.js";

/** What somebody says. Read also means delivered. */
export interface ReceiptValues {
  readonly deliveredNumber?: number | undefined;
  readonly readNumber?: number | undefined;
}

/** How far somebody is in a conversation, as the contract describes it. */
export interface ReceiptResponse {
  conversationId: string;
  userId: string;
  deliveredNumber: number;
  readNumber: number;
  /** What all others have, for whoever gets this. Missing when there are many members. */
  deliveredToAllNumber?: number;
  readByAllNumber?: number;
}

/** Notes how far people are. The numbers only go up. */
@Injectable()
export class ReceiptService {
  private readonly logger = new Logger(ReceiptService.name);

  constructor(
    private readonly access: ConversationAccess,

    private readonly live: ChatLive,
    private readonly uow: UnitOfWork,
  ) {}

  /**
   * The others hear of it when something changed.
   *
   * @throws ConversationNotFoundError
   * @throws ValidationFailedError when nothing is sent.
   */
  async update(
    { id, organizationId }: MemberCaller,
    conversationId: string,
    { deliveredNumber, readNumber }: ReceiptValues,
  ): Promise<ReceiptResponse> {
    const { views, isNew } = await this.uow.runFor(organizationId, async () => {
      const own = await this.access.find(conversationId, id);
      if (deliveredNumber === undefined && readNumber === undefined)
        throw new ValidationFailedError([{ field: "body", code: "REQUIRED" }]);
      const raised = await this.access.raise(conversationId, id, {
        deliveredNumber: deliveredNumber ?? 0,
        readNumber: readNumber ?? 0,
      });
      return { views: await this.viewsOf(own), isNew: raised !== undefined };
    });
    const receipt = views.find(({ userIds }) => userIds.includes(id))?.receipt;
    if (receipt === undefined) throw new Error("Somebody without a receipt");
    if (isNew) await this.tell(organizationId, views);
    return receipt;
  }

  private async tell(
    organizationId: string,
    views: readonly ReceiptView[],
  ): Promise<void> {
    try {
      await Promise.all(
        views.map(async ({ userIds, receipt }) =>
          this.live.toPeople(organizationId, userIds, {
            type: "RECEIPT_CHANGED",
            body: { receipt },
          }),
        ),
      );
    } catch (error) {
      this.logger.warn({ err: error }, "not everybody heard of a receipt");
    }
  }

  /** The receipt for everybody who hears of it. With many members only the person does. */
  private async viewsOf({
    conversationId,
    userId,
    memberCount,
    lastNumber,
  }: Membership): Promise<ReceiptView[]> {
    if (hasManyMembers(memberCount)) {
      const own = await this.access.member(conversationId, userId);
      return own === undefined
        ? []
        : [{ userIds: [userId], receipt: receiptOf(conversationId, own) }];
    }
    const members = await this.access.members(conversationId);
    const own = members.find((member) => member.userId === userId);
    if (own === undefined) return [];
    const receipt = receiptOf(conversationId, own);
    return lowestOfOthers(members, lastNumber).map(
      ({ userIds, ...lowest }) => ({
        userIds,
        receipt: { ...receipt, ...lowest },
      }),
    );
  }
}

/** A receipt as some of the members see it. */
interface ReceiptView {
  readonly userIds: readonly string[];
  readonly receipt: ReceiptResponse;
}

function receiptOf(
  conversationId: string,
  { userId, deliveredNumber, readNumber }: ConversationMember,
): ReceiptResponse {
  return { conversationId, userId, deliveredNumber, readNumber };
}
