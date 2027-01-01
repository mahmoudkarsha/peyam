import { Injectable, type OnModuleInit } from "@nestjs/common";
import { LiveMessages } from "@/shared/live/messages/live-messages.js";
import { AttentionService } from "../../../application/attention.service.js";
import { LIMITS } from "../../../application/message-limits.js";
import { MessageSending } from "../../../application/message-sending.js";
import { ReceiptService } from "../../../application/receipt.service.js";
import {
  ConversationMessage,
  MessageSendMessage,
  ReceiptSendMessage,
  TypingSendMessage,
} from "./message.messages.js";

/** What clients send about messages over the live connection. Each use case looks itself whether the person is in the conversation. */
@Injectable()
export class MessageHandler implements OnModuleInit {
  constructor(
    private readonly messages: LiveMessages,
    private readonly sending: MessageSending,
    private readonly receipts: ReceiptService,
    private readonly attention: AttentionService,
  ) {}

  onModuleInit(): void {
    this.takeMessages();
    this.takeMoments();
  }

  /** The same as over HTTP. */
  private takeMessages(): void {
    this.messages.on(
      {
        type: "MESSAGE_SEND",
        needs: "message:create",
        body: MessageSendMessage,
        limit: LIMITS.sendMessage,
      },
      async ({ conversationId, message }, { caller }) => ({
        message: await this.sending.send(caller, conversationId, message),
      }),
    );
    this.messages.on(
      {
        type: "RECEIPT_SEND",
        needs: "message:read",
        body: ReceiptSendMessage,
        limit: LIMITS.updateReceipt,
      },
      async ({ conversationId, receipt }, { caller }) => {
        await this.receipts.update(caller, conversationId, receipt);
        return undefined;
      },
    );
  }

  /** What is only here, and isn't stored. */
  private takeMoments(): void {
    this.messages.on(
      {
        type: "TYPING_SEND",
        needs: "message:create",
        body: TypingSendMessage,
        limit: LIMITS.typing,
      },
      async ({ conversationId, typing }, { caller }) => {
        await this.attention.typing(caller, conversationId, typing);
        return undefined;
      },
    );
    this.messages.on(
      {
        type: "POKE_SEND",
        needs: "message:create",
        body: ConversationMessage,
        limit: LIMITS.poke,
      },
      async ({ conversationId }, { caller }) => {
        await this.attention.poke(caller, conversationId);
        return undefined;
      },
    );
  }
}
