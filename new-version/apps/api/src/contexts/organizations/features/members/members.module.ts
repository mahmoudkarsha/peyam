import { Module } from "@nestjs/common";
import { CustomersModule } from "../customers/index.js";
import { MemberProfilesModule } from "../member-profiles/index.js";
import { DbMailReaderRepository } from "./adapters/driven/persistence/db-mail-reader.repository.js";
import { SubscriptionsModule } from "../subscriptions/index.js";
import { DbMemberRepository } from "./adapters/driven/persistence/db-member.repository.js";
import { MemberController } from "./adapters/driving/web/member.controller.js";
import { OwnMembershipController } from "./adapters/driving/web/own-membership.controller.js";
import { MailReaders } from "./application/mail-readers.js";
import { MemberDirectory } from "./application/member-directory.js";
import { MemberViews } from "./application/member-views.js";
import { MemberService } from "./application/member.service.js";
import { Memberships } from "./application/memberships.js";
import { MailReaderRepository } from "./application/ports/mail-reader.repository.js";
import { MemberRepository } from "./application/ports/member.repository.js";

/** Binds every port to its adapter (DES-HEX-02c). */
@Module({
  imports: [CustomersModule, MemberProfilesModule, SubscriptionsModule],
  controllers: [MemberController, OwnMembershipController],
  providers: [
    Memberships,
    MemberService,
    MemberViews,
    MailReaders,
    MemberDirectory,
    { provide: MailReaderRepository, useClass: DbMailReaderRepository },
    { provide: MemberRepository, useClass: DbMemberRepository },
  ],
  exports: [Memberships, MailReaders, MemberDirectory],
})
export class MembersModule {}
