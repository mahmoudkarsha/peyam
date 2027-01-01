import { Module } from "@nestjs/common";
import { AccountsModule } from "./features/accounts/index.js";
import { AddedMembersModule } from "./features/added-members/index.js";
import { MemberSessionsModule } from "./features/member-sessions/index.js";
import { OpenLoginsModule } from "./features/open-logins/index.js";
import { OrganizationInvitationsModule } from "./features/organization-invitations/index.js";
import { PlatformAccountsModule } from "./features/platform-accounts/index.js";
import { ProfileModule } from "./features/profile/index.js";
import { RegistrationModule } from "./features/registration/index.js";

/** Who may have an account, and what belongs to a person and not to an organization. It imports the modules of its features, and exports only what other areas may ask. */
@Module({
  imports: [
    RegistrationModule,
    ProfileModule,
    AccountsModule,
    PlatformAccountsModule,
    OrganizationInvitationsModule,
    MemberSessionsModule,
    AddedMembersModule,
    OpenLoginsModule,
  ],
  exports: [AccountsModule, PlatformAccountsModule, OpenLoginsModule],
})
export class AuthenticationAreaModule {}
