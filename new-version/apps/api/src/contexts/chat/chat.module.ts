import { Module } from "@nestjs/common";
import { OrganizationsAreaModule } from "@/contexts/organizations/index.js";
import { ChatDataOwner } from "./chat-data-owner.js";
import { ChangesModule } from "./features/changes/index.js";
import { ConversationsModule } from "./features/conversations/index.js";
import { ExportModule } from "./features/export/index.js";
import { FileAccessModule } from "./features/file-access/index.js";
import { FilesModule } from "./features/files/index.js";
import { MessagesModule } from "./features/messages/index.js";
import { NotificationsModule } from "./features/notifications/index.js";
import { OrganizationExportModule } from "./features/organization-export/index.js";
import { OverviewModule } from "./features/overview/index.js";
import { PastCallsModule } from "./features/past-calls/index.js";
import { PresenceModule } from "./features/presence/index.js";

/** What people of an organization write and show to each other. It imports the modules of its features, and exports only what other areas may ask. */
@Module({
  imports: [
    ConversationsModule,
    MessagesModule,
    ChangesModule,
    PastCallsModule,
    FilesModule,
    FileAccessModule,
    PresenceModule,
    ExportModule,
    NotificationsModule,
    OverviewModule,
    OrganizationExportModule,
    OrganizationsAreaModule,
  ],
  providers: [ChatDataOwner],
  exports: [
    ConversationsModule,
    MessagesModule,
    FilesModule,
    ExportModule,
    NotificationsModule,
    OverviewModule,
  ],
})
export class ChatAreaModule {}
