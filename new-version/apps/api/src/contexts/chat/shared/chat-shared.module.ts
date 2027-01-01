import { Module } from "@nestjs/common";
import { ChangeClock } from "./change-clock.js";
import { ChatLive, RelayedChatLive } from "./chat-live.js";

/** What several features of the chat use. */
@Module({
  providers: [ChangeClock, { provide: ChatLive, useClass: RelayedChatLive }],
  exports: [ChangeClock, ChatLive],
})
export class ChatSharedModule {}
