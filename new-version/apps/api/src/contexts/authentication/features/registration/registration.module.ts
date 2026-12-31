import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "@/config/env.schema.js";
import { EmailModule } from "@/shared/email/email.module.js";
import { DbAccountInvitationRepository } from "./adapters/driven/persistence/db-account-invitation.repository.js";
import { DbPlatformSwitches } from "./adapters/driven/persistence/db-platform-switches.js";
import {
  OutboxInvitationMail,
  SIGN_UP_ADDRESS,
} from "./adapters/driven/persistence/outbox-invitation-mail.js";
import { AccountCreatedRules } from "./adapters/driving/auth/account-created.rules.js";
import { SignUpRules } from "./adapters/driving/auth/sign-up.rules.js";
import { SendAccountInvitationConsumer } from "./adapters/driving/messaging/send-account-invitation.consumer.js";
import { AccountInvitationSchedules } from "./adapters/driving/schedules/account-invitation-schedules.js";
import { AccountInvitationController } from "./adapters/driving/web/account-invitation.controller.js";
import { RegistrationController } from "./adapters/driving/web/registration.controller.js";
import { AccountInvitationService } from "./application/account-invitation.service.js";
import { AccountInvitationRepository } from "./application/ports/account-invitation.repository.js";
import { InvitationMail } from "./application/ports/invitation-mail.js";
import { PlatformSwitches } from "./application/ports/platform-switches.js";
import { RegistrationService } from "./application/registration.service.js";

type Config = ConfigService<Env, true>;

/** Binds every port of registration to its adapter. */
@Module({
  imports: [EmailModule],
  controllers: [RegistrationController, AccountInvitationController],
  providers: [
    AccountInvitationService,
    RegistrationService,
    {
      provide: AccountInvitationRepository,
      useClass: DbAccountInvitationRepository,
    },
    { provide: PlatformSwitches, useClass: DbPlatformSwitches },
    { provide: InvitationMail, useClass: OutboxInvitationMail },
    {
      provide: SIGN_UP_ADDRESS,
      inject: [ConfigService],
      useFactory: (config: Config): string =>
        config.get("WEB_ORIGIN", { infer: true }),
    },
    SignUpRules,
    AccountCreatedRules,
    SendAccountInvitationConsumer,
    AccountInvitationSchedules,
  ],
})
export class RegistrationModule {}
