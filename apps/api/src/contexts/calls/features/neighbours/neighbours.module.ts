import { Module } from "@nestjs/common";
import { ChatAreaModule } from "@/contexts/chat/index.js";
import { OrganizationsAreaModule } from "@/contexts/organizations/index.js";
import { ChatCallAlerts } from "./adapters/driven/chat/chat-call-alerts.js";
import { ChatCallConversations } from "./adapters/driven/chat/chat-call-conversations.js";
import { ChatCallMessages } from "./adapters/driven/chat/chat-call-messages.js";
import { ChatCallStorage } from "./adapters/driven/chat/chat-call-storage.js";
import { LiveCallClients } from "./adapters/driven/live/live-call-clients.js";
import { OrganizationCallMembers } from "./adapters/driven/organizations/organization-call-members.js";
import { OrganizationCallPeople } from "./adapters/driven/organizations/organization-call-people.js";
import { OrganizationCallPolicies } from "./adapters/driven/organizations/organization-call-policies.js";
import { CallAlerts } from "./application/ports/call-alerts.js";
import { CallClients } from "./application/ports/call-clients.js";
import { CallConversations } from "./application/ports/call-conversations.js";
import { CallMembers } from "./application/ports/call-members.js";
import { CallMessages } from "./application/ports/call-messages.js";
import { CallPeople } from "./application/ports/call-people.js";
import { CallPolicies } from "./application/ports/call-policies.js";
import { CallStorage } from "./application/ports/call-storage.js";

/** What calls and recordings ask of others. Binds every port to its adapter (DES-HEX-02c). */
@Module({
  imports: [OrganizationsAreaModule, ChatAreaModule],
  providers: [
    { provide: CallPolicies, useClass: OrganizationCallPolicies },
    { provide: CallMembers, useClass: OrganizationCallMembers },
    { provide: CallPeople, useClass: OrganizationCallPeople },
    { provide: CallConversations, useClass: ChatCallConversations },
    { provide: CallMessages, useClass: ChatCallMessages },
    { provide: CallStorage, useClass: ChatCallStorage },
    { provide: CallAlerts, useClass: ChatCallAlerts },
    { provide: CallClients, useClass: LiveCallClients },
  ],
  exports: [
    CallPolicies,
    CallMembers,
    CallPeople,
    CallConversations,
    CallMessages,
    CallStorage,
    CallAlerts,
    CallClients,
  ],
})
export class NeighboursModule {}
