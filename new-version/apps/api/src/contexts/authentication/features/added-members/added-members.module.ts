import { Module } from "@nestjs/common";
import { OrganizationsAreaModule } from "@/contexts/organizations/index.js";
import { AccountsModule } from "../accounts/index.js";
import { AddressRefusals } from "../../shared/address-refusals.js";
import { AreaOrganizationPeople } from "./adapters/driven/organizations/area-organization-people.js";
import { AddedMemberController } from "./adapters/driving/web/added-member.controller.js";
import { AddedMemberService } from "./application/added-member.service.js";
import { OrganizationPeople } from "./application/ports/organization-people.js";

/** Binds every port to its adapter (DES-HEX-02c). */
@Module({
  imports: [OrganizationsAreaModule, AccountsModule],
  controllers: [AddedMemberController],
  providers: [
    AddedMemberService,
    AddressRefusals,
    { provide: OrganizationPeople, useClass: AreaOrganizationPeople },
  ],
})
export class AddedMembersModule {}
