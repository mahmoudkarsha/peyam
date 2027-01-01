import { Module } from "@nestjs/common";
import { ChatSharedModule } from "../../shared/chat-shared.module.js";
import { ConversationsModule } from "../conversations/index.js";
import { FilesModule } from "../files/index.js";
import { DbMessageRepository } from "./adapters/driven/persistence/db-message.repository.js";
import { MessageHandler } from "./adapters/driving/live/message.handler.js";
import { MessageController } from "./adapters/driving/web/message.controller.js";
import { AttentionService } from "./application/attention.service.js";
import { CallMessages } from "./application/call-messages.js";
import { MessageNews } from "./application/message-news.js";
import { MessageNotices } from "./application/message-notices.js";
import { MessageSending } from "./application/message-sending.js";
import { MessageService } from "./application/message.service.js";
import { MessageRepository } from "./application/ports/message.repository.js";
import { ReceiptService } from "./application/receipt.service.js";

/** Binds the ports of the messages to their adapters. */
@Module({
  imports: [ChatSharedModule, ConversationsModule, FilesModule],
  controllers: [MessageController],
  providers: [
    MessageService,
    MessageSending,
    ReceiptService,
    AttentionService,
    CallMessages,
    MessageNotices,
    MessageNews,
    MessageHandler,
    { provide: MessageRepository, useClass: DbMessageRepository },
  ],
  exports: [CallMessages, MessageNotices],
})
export class MessagesModule {}
