import { Module } from "@nestjs/common";
import { RegisterPresences } from "./adapters/driven/live/register-presences.js";
import { DbPeopleRepository } from "./adapters/driven/persistence/db-people.repository.js";
import { DbProfileRepository } from "./adapters/driven/persistence/db-profile.repository.js";
import { GiveMemberProfileConsumer } from "./adapters/driving/messaging/give-member-profile.consumer.js";
import { MemberProfileController } from "./adapters/driving/web/member-profile.controller.js";
import { MemberLookupService } from "./application/member-lookup.service.js";
import { MemberPictures } from "./application/member-pictures.js";
import { MemberProfiles } from "./application/member-profiles.js";
import { People } from "./application/people.js";
import { PeopleRepository } from "./application/ports/people.repository.js";
import { Presences } from "./application/ports/presences.js";
import { ProfileRepository } from "./application/ports/profile.repository.js";

/** Binds every port to its adapter (DES-HEX-02c). */
@Module({
  controllers: [MemberProfileController],
  providers: [
    MemberProfiles,
    MemberPictures,
    MemberLookupService,
    People,
    GiveMemberProfileConsumer,
    { provide: Presences, useClass: RegisterPresences },
    { provide: ProfileRepository, useClass: DbProfileRepository },
    { provide: PeopleRepository, useClass: DbPeopleRepository },
  ],
  exports: [MemberProfiles, MemberPictures, People],
})
export class MemberProfilesModule {}
