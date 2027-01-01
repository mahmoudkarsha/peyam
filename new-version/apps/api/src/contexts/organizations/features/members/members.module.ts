import { Module } from "@nestjs/common";
import { CustomersModule } from "../customers/index.js";
import { MemberProfilesModule } from "../member-profiles/index.js";
import { DbMemberRepository } from "./adapters/driven/persistence/db-member.repository.js";
import { MemberController } from "./adapters/driving/web/member.controller.js";
import { OwnMembershipController } from "./adapters/driving/web/own-membership.controller.js";
import { MemberDirectory } from "./application/member-directory.js";
import { MemberService } from "./application/member.service.js";
import { Memberships } from "./application/memberships.js";
import { MemberRepository } from "./application/ports/member.repository.js";

/** Binds every port to its adapter (DES-HEX-02c). */
@Module({
  imports: [CustomersModule, MemberProfilesModule],
  controllers: [MemberController, OwnMembershipController],
  providers: [
    Memberships,
    MemberService,
    MemberDirectory,
    { provide: MemberRepository, useClass: DbMemberRepository },
  ],
  exports: [Memberships, MemberDirectory],
})
export class MembersModule {}
