import { Module } from "@nestjs/common";
import { OrganizationsAreaModule } from "@/contexts/organizations/index.js";
import { AreaManagedMembers } from "./adapters/driven/organizations/area-managed-members.js";
import { DbMemberSessionRepository } from "./adapters/driven/persistence/db-member-session.repository.js";
import { SingleDeviceRules } from "./adapters/driving/auth/single-device.rules.js";
import { MemberSessionController } from "./adapters/driving/web/member-session.controller.js";
import { MemberSessionService } from "./application/member-session.service.js";
import { ManagedMembers } from "./application/ports/managed-members.js";
import { MemberSessionRepository } from "./application/ports/member-session.repository.js";

/** Binds every port to its adapter (DES-HEX-02c). */
@Module({
  imports: [OrganizationsAreaModule],
  controllers: [MemberSessionController],
  providers: [
    MemberSessionService,
    SingleDeviceRules,
    { provide: ManagedMembers, useClass: AreaManagedMembers },
    { provide: MemberSessionRepository, useClass: DbMemberSessionRepository },
  ],
})
export class MemberSessionsModule {}
