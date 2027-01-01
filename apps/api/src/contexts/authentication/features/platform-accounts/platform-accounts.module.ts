import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "@/config/env.schema.js";
import { EmailModule } from "@/shared/email/email.module.js";
import { DbPlatformAccountRepository } from "./adapters/driven/persistence/db-platform-account.repository.js";
import {
  OutboxAccountMail,
  PASSWORD_PAGE,
} from "./adapters/driven/persistence/outbox-account-mail.js";
import { SendPlatformAccountEmailConsumer } from "./adapters/driving/messaging/send-platform-account-email.consumer.js";
import { PlatformAccounts } from "./application/platform-accounts.js";
import { AccountMail } from "./application/ports/account-mail.js";
import { PlatformAccountRepository } from "./application/ports/platform-account.repository.js";

/** Binds the ports of the accounts of everybody to their adapters. */
@Module({
  imports: [EmailModule],
  providers: [
    PlatformAccounts,
    SendPlatformAccountEmailConsumer,
    {
      provide: PlatformAccountRepository,
      useClass: DbPlatformAccountRepository,
    },
    { provide: AccountMail, useClass: OutboxAccountMail },
    {
      provide: PASSWORD_PAGE,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>): string =>
        `${config.get("WEB_ORIGIN", { infer: true })}/reset-password`,
    },
  ],
  exports: [PlatformAccounts],
})
export class PlatformAccountsModule {}
