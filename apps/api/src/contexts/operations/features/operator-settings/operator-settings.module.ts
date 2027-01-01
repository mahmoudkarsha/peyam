import { Module } from "@nestjs/common";
import { AuthenticationAreaModule } from "@/contexts/authentication/index.js";
import { EmailModule } from "@/shared/email/email.module.js";
import { ConsoleLog } from "../../shared/console-log.js";
import { FirstVisit } from "../../shared/first-visit.js";
import { SmtpAdminNotices } from "./adapters/driven/email/smtp-admin-notices.js";
import { SmtpMailChannel } from "./adapters/driven/email/smtp-mail-channel.js";
import { Confirmations } from "./adapters/driving/web/confirmations.js";
import { LimitsController } from "./adapters/driving/web/limits.controller.js";
import { MailSettingsController } from "./adapters/driving/web/mail-settings.controller.js";
import { LimitsService } from "./application/limits.service.js";
import { MailSettingsChanges } from "./application/mail-settings-changes.js";
import { MailSettingsService } from "./application/mail-settings.service.js";
import { AdminNotices } from "./application/ports/admin-notices.js";
import { MailChannel } from "./application/ports/mail-channel.js";

/** Binds every port to its adapter (DES-HEX-02c). What is stored comes from `shared/operator-settings`. */
@Module({
  imports: [EmailModule, AuthenticationAreaModule],
  controllers: [LimitsController, MailSettingsController],
  providers: [
    LimitsService,
    MailSettingsService,
    MailSettingsChanges,
    ConsoleLog,
    FirstVisit,
    Confirmations,
    { provide: MailChannel, useClass: SmtpMailChannel },
    { provide: AdminNotices, useClass: SmtpAdminNotices },
  ],
})
export class OperatorSettingsFeatureModule {}
