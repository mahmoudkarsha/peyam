import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Put,
  Query,
} from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { CurrentMember } from "@/shared/authentication/current-caller.js";
import { Needs } from "@/shared/authorization/authorization.guard.js";
import { LocationOf } from "@/shared/http/location-of.js";
import { IdParam } from "@/shared/http/request-values.js";
import type { MessageResponse } from "../../../../../shared/message.js";
import { MessageSending } from "../../../application/message-sending.js";
import {
  type MessageHistory,
  MessageService,
} from "../../../application/message.service.js";
import {
  type ReceiptResponse,
  ReceiptService,
} from "../../../application/receipt.service.js";
import {
  MessageChangesRequest,
  MessageHistoryQuery,
  NewMessageRequest,
  ReceiptRequest,
} from "./message.requests.js";

/** The messages of a conversation, and how far somebody is in it. */
@Controller("v1")
export class MessageController {
  constructor(
    private readonly messages: MessageService,
    private readonly sending: MessageSending,
    private readonly receipts: ReceiptService,
  ) {}

  @Needs("message:read")
  @Get("conversations/:conversationId/messages")
  async list(
    @CurrentMember() caller: MemberCaller,
    @IdParam("conversationId") conversationId: string,
    @Query() range: MessageHistoryQuery,
  ): Promise<MessageHistory> {
    return this.messages.list(caller, conversationId, range);
  }

  /** The same as `MESSAGE_SEND` of the live connection. */
  @Needs("message:create")
  @LocationOf("/v1/messages")
  @Post("conversations/:conversationId/messages")
  async send(
    @CurrentMember() caller: MemberCaller,
    @IdParam("conversationId") conversationId: string,
    @Body() values: NewMessageRequest,
  ): Promise<MessageResponse> {
    const { message, tell } = await this.sending.send(
      caller,
      conversationId,
      values,
    );
    await tell();
    return message;
  }

  /** The same as `RECEIPT_SEND` of the live connection. */
  @Needs("message:read")
  @Put("conversations/:conversationId/receipt")
  async updateReceipt(
    @CurrentMember() caller: MemberCaller,
    @IdParam("conversationId") conversationId: string,
    @Body() values: ReceiptRequest,
  ): Promise<ReceiptResponse> {
    const { receipt, tell } = await this.receipts.update(
      caller,
      conversationId,
      values,
    );
    await tell();
    return receipt;
  }

  @Needs("message:create")
  @Patch("messages/:messageId")
  async edit(
    @CurrentMember() caller: MemberCaller,
    @IdParam("messageId") messageId: string,
    @Body() { text }: MessageChangesRequest,
  ): Promise<MessageResponse> {
    return this.messages.edit(caller, messageId, text);
  }

  @Needs("message:create")
  @Delete("messages/:messageId")
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @CurrentMember() caller: MemberCaller,
    @IdParam("messageId") messageId: string,
  ): Promise<void> {
    await this.messages.delete(caller, messageId);
  }
}
