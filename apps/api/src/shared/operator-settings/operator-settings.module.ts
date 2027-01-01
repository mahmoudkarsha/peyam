import { Global, Module, type OnApplicationShutdown } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "@/config/env.schema.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { mailCatcherAt } from "@/shared/email/mail-catcher.js";
import { SecretBox } from "@/shared/encryption/secret-box.js";
import { LiveSettings } from "./live-settings.js";
import { OperatorLimits } from "./operator-limits.js";
import { ServiceSettings } from "./service-settings.js";
import { readStoredSettings } from "./stored-settings.js";
import { LimitStore } from "./stores/limit-store.js";
import { MailServerStore } from "./stores/mail-server-store.js";
import { PlatformSwitchStore } from "./stores/platform-switch-store.js";

/** What super admins change in the operations console, for every part of the app that needs it. */
@Global()
@Module({
  providers: [
    LimitStore,
    MailServerStore,
    PlatformSwitchStore,
    {
      provide: LiveSettings,
      inject: [UnitOfWork],
      useFactory: async (uow: UnitOfWork) =>
        LiveSettings.start(async () => readStoredSettings(uow)),
    },
    {
      provide: OperatorLimits,
      inject: [LiveSettings],
      useFactory: (live: LiveSettings) => new OperatorLimits(live),
    },
    {
      provide: ServiceSettings,
      inject: [LiveSettings, SecretBox, ConfigService],
      useFactory: (
        live: LiveSettings,
        box: SecretBox,
        config: ConfigService<Env, true>,
      ) =>
        new ServiceSettings(
          live,
          box,
          mailCatcherAt(config.get("MAIL_CATCHER", { infer: true })),
        ),
    },
  ],
  exports: [
    LiveSettings,
    OperatorLimits,
    ServiceSettings,
    LimitStore,
    MailServerStore,
    PlatformSwitchStore,
  ],
})
export class OperatorSettingsModule implements OnApplicationShutdown {
  constructor(private readonly live: LiveSettings) {}

  async onApplicationShutdown(): Promise<void> {
    await this.live.stop();
  }
}
