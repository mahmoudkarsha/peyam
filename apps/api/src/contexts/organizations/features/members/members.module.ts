import { Module } from "@nestjs/common";
import { EmailModule } from "@/shared/email/email.module.js";
import { CustomersModule } from "../customers/index.js";
import { MemberProfilesModule } from "../member-profiles/index.js";
import { DbMailReaderRepository } from "./adapters/driven/persistence/db-mail-reader.repository.js";
import { SubscriptionsModule } from "../subscriptions/index.js";
import { DbMemberRepository } from "./adapters/driven/persistence/db-member.repository.js";
import { OutboxOwnerMail } from "./adapters/driven/persistence/outbox-owner-mail.js";
import { SendNewOwnerEmailConsumer } from "./adapters/driving/messaging/send-new-owner-email.consumer.js";
import { MemberController } from "./adapters/driving/web/member.controller.js";
import { OwnMembershipController } from "./adapters/driving/web/own-membership.controller.js";
import { LiveListNews } from "./adapters/driven/live/live-list-news.js";
import { ManagedListsListener } from "./adapters/driving/events/managed-lists.listener.js";
import { MailReaders } from "./application/mail-readers.js";
import { MemberDirectory } from "./application/member-directory.js";
import { MemberViews } from "./application/member-views.js";
import { ManagerNews } from "./application/manager-news.js";
import { MemberService } from "./application/member.service.js";
import { ListNews } from "./application/ports/list-news.js";
import { Memberships } from "./application/memberships.js";
import { MailReaderRepository } from "./application/ports/mail-reader.repository.js";
import { MemberRepository } from "./application/ports/member.repository.js";
import { OwnerMail } from "./application/ports/owner-mail.js";

/** Binds every port to its adapter (DES-HEX-02c). */
@Module({
  imports: [
    EmailModule,
    CustomersModule,
    MemberProfilesModule,
    SubscriptionsModule,
  ],
  controllers: [MemberController, OwnMembershipController],
  providers: [
    Memberships,
    MemberService,
    MemberViews,
    MailReaders,
    MemberDirectory,
    SendNewOwnerEmailConsumer,
    { provide: OwnerMail, useClass: OutboxOwnerMail },
    ManagerNews,
    ManagedListsListener,
    { provide: ListNews, useClass: LiveListNews },
    { provide: MailReaderRepository, useClass: DbMailReaderRepository },
    { provide: MemberRepository, useClass: DbMemberRepository },
  ],
  exports: [Memberships, MailReaders, MemberDirectory],
})
export class MembersModule {}
