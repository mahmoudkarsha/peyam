import { Module } from "@nestjs/common";
import { RegisterPresences } from "./adapters/driven/live/register-presences.js";
import { DbContactRepository } from "./adapters/driven/persistence/db-contact.repository.js";
import { DbPeopleRepository } from "./adapters/driven/persistence/db-people.repository.js";
import { DbProfileRepository } from "./adapters/driven/persistence/db-profile.repository.js";
import { MemberLeftListener } from "./adapters/driving/events/member-left.listener.js";
import { GiveMemberProfileConsumer } from "./adapters/driving/messaging/give-member-profile.consumer.js";
import { ContactController } from "./adapters/driving/web/contact.controller.js";
import { MemberProfileController } from "./adapters/driving/web/member-profile.controller.js";
import { ContactService } from "./application/contacts.service.js";
import { MemberLookupService } from "./application/member-lookup.service.js";
import { MemberPictures } from "./application/member-pictures.js";
import { MemberProfiles } from "./application/member-profiles.js";
import { People } from "./application/people.js";
import { ContactRepository } from "./application/ports/contact.repository.js";
import { PeopleRepository } from "./application/ports/people.repository.js";
import { Presences } from "./application/ports/presences.js";
import { ProfileRepository } from "./application/ports/profile.repository.js";

/** Binds every port to its adapter (DES-HEX-02c). */
@Module({
  controllers: [MemberProfileController, ContactController],
  providers: [
    MemberProfiles,
    MemberPictures,
    MemberLookupService,
    People,
    ContactService,
    GiveMemberProfileConsumer,
    MemberLeftListener,
    { provide: Presences, useClass: RegisterPresences },
    { provide: ProfileRepository, useClass: DbProfileRepository },
    { provide: ContactRepository, useClass: DbContactRepository },
    { provide: PeopleRepository, useClass: DbPeopleRepository },
  ],
  exports: [MemberProfiles, MemberPictures, People, Presences],
})
export class MemberProfilesModule {}
