import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "@/config/env.schema.js";
import { ServiceSettings } from "@/shared/operator-settings/service-settings.js";
import { CurrentEmailSender } from "./current-email-sender.js";
import { EmailSender } from "./email-sender.js";
import { EmailWriter } from "./email-writer.js";
import { SmtpMail } from "./smtp-mail.js";

/** Gives the app one way to write and send emails. */
@Module({
  providers: [
    {
      provide: EmailWriter,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) =>
        new EmailWriter(config.get("PLATFORM_NAME", { infer: true })),
    },
    {
      provide: SmtpMail,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) =>
        new SmtpMail(config.get("ALLOW_PRIVATE_NETWORK", { infer: true })),
    },
    {
      provide: EmailSender,
      inject: [ServiceSettings, SmtpMail],
      useFactory: (services: ServiceSettings, mail: SmtpMail) =>
        new CurrentEmailSender(services, mail),
    },
  ],
  exports: [EmailSender, EmailWriter, SmtpMail],
})
export class EmailModule {}
