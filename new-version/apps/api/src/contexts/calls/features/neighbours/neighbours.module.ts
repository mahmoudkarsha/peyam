import { Module } from "@nestjs/common";
import { OrganizationsAreaModule } from "@/contexts/organizations/index.js";
import { OrganizationCallPolicies } from "./adapters/driven/organizations/organization-call-policies.js";
import { DbCallMembers } from "./adapters/driven/persistence/db-call-members.js";
import {
  UnconnectedConversations,
  UnconnectedMessages,
  UnconnectedPeople,
} from "./adapters/driven/unconnected/unconnected-chat.js";
import {
  UnconnectedClientMessages,
  UnconnectedClients,
} from "./adapters/driven/unconnected/unconnected-clients.js";
import { CallClientMessages } from "../../shared/client-messages.js";
import { CallClients } from "./application/ports/call-clients.js";
import { CallConversations } from "./application/ports/call-conversations.js";
import { CallMembers } from "./application/ports/call-members.js";
import { CallMessages } from "./application/ports/call-messages.js";
import { CallPeople } from "./application/ports/call-people.js";
import { CallPolicies } from "./application/ports/call-policies.js";

/** What calls and recordings ask of others. Those that are called "unconnected" wait for code of another branch. */
@Module({
  imports: [OrganizationsAreaModule],
  providers: [
    { provide: CallPolicies, useClass: OrganizationCallPolicies },
    { provide: CallMembers, useClass: DbCallMembers },
    { provide: CallConversations, useClass: UnconnectedConversations },
    { provide: CallMessages, useClass: UnconnectedMessages },
    { provide: CallPeople, useClass: UnconnectedPeople },
    { provide: CallClients, useClass: UnconnectedClients },
    { provide: CallClientMessages, useClass: UnconnectedClientMessages },
  ],
  exports: [
    CallPolicies,
    CallMembers,
    CallConversations,
    CallMessages,
    CallPeople,
    CallClients,
    CallClientMessages,
  ],
})
export class NeighboursModule {}
