import { Module } from "@nestjs/common";
import { OrganizationsAreaModule } from "@/contexts/organizations/index.js";
import { ChatDataOwner } from "./chat-data-owner.js";
import { ChangesModule } from "./features/changes/index.js";
import { ConversationsModule } from "./features/conversations/index.js";
import { ExportModule } from "./features/export/index.js";
import { FileAccessModule } from "./features/file-access/index.js";
import { MessagesModule } from "./features/messages/index.js";

/** What people of an organization write and show to each other. It imports the modules of its features, and exports only what other areas may ask. */
@Module({
  imports: [
    ConversationsModule,
    MessagesModule,
    ChangesModule,
    FileAccessModule,
    ExportModule,
    OrganizationsAreaModule,
  ],
  providers: [ChatDataOwner],
  exports: [ConversationsModule, MessagesModule, ExportModule],
})
export class ChatAreaModule {}
