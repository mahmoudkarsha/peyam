import { Module } from "@nestjs/common";
import { OrganizationsAreaModule } from "@/contexts/organizations/index.js";
import { ChatSharedModule } from "../../shared/chat-shared.module.js";
import { FilesModule } from "../files/index.js";
import { AreaChatPeople } from "./adapters/driven/organizations/area-chat-people.js";
import { DbConversationRows } from "./adapters/driven/persistence/db-conversation-rows.js";
import { DbConversationRepository } from "./adapters/driven/persistence/db-conversation.repository.js";
import { MemberLeftListener } from "./adapters/driving/events/member-left.listener.js";
import { ConversationJobsConsumer } from "./adapters/driving/messaging/conversation-jobs.consumer.js";
import { ConversationRooms } from "./adapters/driving/live/conversation-rooms.js";
import { RemovalSchedules } from "./adapters/driving/schedules/removal-schedules.js";
import { ConversationMemberController } from "./adapters/driving/web/conversation-member.controller.js";
import { ConversationController } from "./adapters/driving/web/conversation.controller.js";
import { ConversationAccess } from "./application/conversation-access.js";
import { ConversationEnding } from "./application/conversation-ending.js";
import { ConversationMemberService } from "./application/conversation-member.service.js";
import { ConversationNews } from "./application/conversation-news.js";
import { ConversationViews } from "./application/conversation-views.js";
import { ConversationService } from "./application/conversation.service.js";
import { ForgetRemovals } from "./application/forget-removals.js";
import { LeavingOrganization } from "./application/leaving-organization.js";
import { ChatPeople } from "./application/ports/chat-people.js";
import { ConversationRows } from "./application/ports/conversation-rows.js";
import { ConversationRepository } from "./application/ports/conversation.repository.js";
import { UnusedFiles } from "./application/unused-files.js";

/** Binds the ports of the conversations to their adapters. */
@Module({
  imports: [ChatSharedModule, FilesModule, OrganizationsAreaModule],
  controllers: [ConversationController, ConversationMemberController],
  providers: [
    ConversationService,
    ConversationMemberService,
    ConversationAccess,
    ConversationViews,
    ConversationNews,
    ConversationEnding,
    LeavingOrganization,
    ForgetRemovals,
    UnusedFiles,
    MemberLeftListener,
    ConversationRooms,
    ConversationJobsConsumer,
    RemovalSchedules,
    { provide: ConversationRepository, useClass: DbConversationRepository },
    { provide: ConversationRows, useClass: DbConversationRows },
    { provide: ChatPeople, useClass: AreaChatPeople },
  ],
  exports: [ConversationAccess, ConversationViews, ChatPeople, UnusedFiles],
})
export class ConversationsModule {}
