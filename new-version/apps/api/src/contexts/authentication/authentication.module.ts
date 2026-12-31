import { Module } from "@nestjs/common";
import { AccountsModule } from "./features/accounts/index.js";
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
  ],
  exports: [AccountsModule, PlatformAccountsModule],
})
export class AuthenticationAreaModule {}
