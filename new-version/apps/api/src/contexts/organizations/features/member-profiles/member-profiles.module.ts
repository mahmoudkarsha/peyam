import { Module } from "@nestjs/common";
import { DbPeopleRepository } from "./adapters/driven/persistence/db-people.repository.js";
import { DbProfileRepository } from "./adapters/driven/persistence/db-profile.repository.js";
import { GiveMemberProfileConsumer } from "./adapters/driving/messaging/give-member-profile.consumer.js";
import { MemberProfileController } from "./adapters/driving/web/member-profile.controller.js";
import { MemberLookupService } from "./application/member-lookup.service.js";
import { MemberProfiles } from "./application/member-profiles.js";
import { People } from "./application/people.js";
import { PeopleRepository } from "./application/ports/people.repository.js";
import { ProfileRepository } from "./application/ports/profile.repository.js";

/** Binds every port to its adapter (DES-HEX-02c). */
@Module({
  controllers: [MemberProfileController],
  providers: [
    MemberProfiles,
    MemberLookupService,
    People,
    GiveMemberProfileConsumer,
    { provide: ProfileRepository, useClass: DbProfileRepository },
    { provide: PeopleRepository, useClass: DbPeopleRepository },
  ],
  exports: [MemberProfiles, People],
})
export class MemberProfilesModule {}
