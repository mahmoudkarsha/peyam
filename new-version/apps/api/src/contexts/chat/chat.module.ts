import { Module } from "@nestjs/common";
import { OrganizationsAreaModule } from "@/contexts/organizations/index.js";
import { ChatDataOwner } from "./chat-data-owner.js";
import { PresenceModule } from "./features/presence/index.js";

/** What people of an organization write and show to each other. It imports the modules of its features, and exports only what other areas may ask: nothing yet. */
@Module({
  imports: [PresenceModule, OrganizationsAreaModule],
  providers: [ChatDataOwner],
})
export class ChatAreaModule {}
