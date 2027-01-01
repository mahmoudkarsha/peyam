import { Module } from "@nestjs/common";
import { ChangeClock } from "./change-clock.js";
import { ChatLive, NobodyHears } from "./chat-live.js";
import { NoFilesYet, ReadyFiles } from "./ready-files.js";
import { SendingLimits } from "./sending-limits.js";

/** What several features of the chat use, and the ports of what isn't here yet: the live connection and the files. */
@Module({
  providers: [
    ChangeClock,
    SendingLimits,
    { provide: ChatLive, useClass: NobodyHears },
    { provide: ReadyFiles, useClass: NoFilesYet },
  ],
  exports: [ChangeClock, SendingLimits, ChatLive, ReadyFiles],
})
export class ChatSharedModule {}
