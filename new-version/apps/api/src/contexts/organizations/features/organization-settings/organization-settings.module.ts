import { Module } from "@nestjs/common";
import { MemberProfilesModule } from "../member-profiles/index.js";
import { SubscriptionsModule } from "../subscriptions/index.js";
import { DbSettingsRepository } from "./adapters/driven/persistence/db-settings.repository.js";
import { EnvServerSettings } from "./adapters/driven/server/env-server-settings.js";
import { PlanAllowsLessListener } from "./adapters/driving/events/plan-allows-less.listener.js";
import { OrganizationSettingsController } from "./adapters/driving/web/organization-settings.controller.js";
import { OrganizationPolicies } from "./application/organization-policies.js";
import { OrganizationSettingsService } from "./application/organization-settings.service.js";
import { ServerSettings } from "./application/ports/server-settings.js";
import { SettingsRepository } from "./application/ports/settings.repository.js";
import { RecordingNoticeService } from "./application/recording-notice.service.js";

/** Binds every port to its adapter (DES-HEX-02c). */
@Module({
  imports: [MemberProfilesModule, SubscriptionsModule],
  controllers: [OrganizationSettingsController],
  providers: [
    OrganizationPolicies,
    OrganizationSettingsService,
    RecordingNoticeService,
    PlanAllowsLessListener,
    { provide: SettingsRepository, useClass: DbSettingsRepository },
    { provide: ServerSettings, useClass: EnvServerSettings },
  ],
  exports: [OrganizationPolicies],
})
export class OrganizationSettingsModule {}
