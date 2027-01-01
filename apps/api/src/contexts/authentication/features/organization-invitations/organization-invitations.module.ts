import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "@/config/env.schema.js";
import { OrganizationsAreaModule } from "@/contexts/organizations/index.js";
import { EmailModule } from "@/shared/email/email.module.js";
import { AccountsModule } from "../accounts/index.js";
import { AddressRefusals } from "../../shared/address-refusals.js";
import { AreaOrganizationMembers } from "./adapters/driven/organizations/area-organization-members.js";
import { DbOrganizationInvitationRepository } from "./adapters/driven/persistence/db-organization-invitation.repository.js";
import {
  INVITATION_ADDRESS,
  OutboxOrganizationInvitationMail,
} from "./adapters/driven/persistence/outbox-organization-invitation-mail.js";
import { SendOrganizationInvitationConsumer } from "./adapters/driving/messaging/send-organization-invitation.consumer.js";
import { OrganizationInvitationSchedules } from "./adapters/driving/schedules/organization-invitation-schedules.js";
import { InvitationLinkController } from "./adapters/driving/web/invitation-link.controller.js";
import { OrganizationInvitationController } from "./adapters/driving/web/organization-invitation.controller.js";
import { InvitationLinkService } from "./application/invitation-link.service.js";
import { OrganizationInvitationService } from "./application/organization-invitation.service.js";
import { OrganizationInvitationMail } from "./application/ports/organization-invitation-mail.js";
import { OrganizationInvitationRepository } from "./application/ports/organization-invitation.repository.js";
import { OrganizationMembers } from "./application/ports/organization-members.js";

/** Binds every port to its adapter (DES-HEX-02c). */
@Module({
  imports: [EmailModule, OrganizationsAreaModule, AccountsModule],
  controllers: [OrganizationInvitationController, InvitationLinkController],
  providers: [
    OrganizationInvitationService,
    InvitationLinkService,
    AddressRefusals,
    SendOrganizationInvitationConsumer,
    OrganizationInvitationSchedules,
    { provide: OrganizationMembers, useClass: AreaOrganizationMembers },
    {
      provide: OrganizationInvitationRepository,
      useClass: DbOrganizationInvitationRepository,
    },
    {
      provide: OrganizationInvitationMail,
      useClass: OutboxOrganizationInvitationMail,
    },
    {
      provide: INVITATION_ADDRESS,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>): string =>
        config.get("WEB_ORIGIN", { infer: true }),
    },
  ],
})
export class OrganizationInvitationsModule {}
