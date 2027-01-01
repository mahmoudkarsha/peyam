import { Injectable, type OnModuleInit } from "@nestjs/common";
import { Jobs } from "@/shared/jobs/jobs.js";
import {
  GIVE_MEMBER_PROFILE,
  type MemberProfileJob,
  MemberProfiles,
} from "../../../application/member-profiles.js";

/** Does the job {@link GIVE_MEMBER_PROFILE}. It opens the transaction of the organization itself. A second run changes nothing. */
@Injectable()
export class GiveMemberProfileConsumer implements OnModuleInit {
  constructor(
    private readonly jobs: Jobs,
    private readonly profiles: MemberProfiles,
  ) {}

  onModuleInit(): void {
    this.jobs.receiveLong(GIVE_MEMBER_PROFILE, async ({ subject, data }) => {
      const { organizationId } = data as MemberProfileJob;
      await this.profiles.give(organizationId, subject);
    });
  }
}
