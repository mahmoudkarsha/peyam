import { Module } from "@nestjs/common";
import { APP_FILTER, APP_GUARD, APP_PIPE } from "@nestjs/core";
import { ThrottlerGuard } from "@nestjs/throttler";
import { environmentModule } from "./config/config.module.js";
import { memoryStoreUrl } from "./config/messaging.config.js";
import { runningSettings } from "./config/running.config.js";
import { AuthenticationAreaModule } from "./contexts/authentication/index.js";
import { CallsAreaModule } from "./contexts/calls/index.js";
import { ChatAreaModule } from "./contexts/chat/index.js";
import { OperationsAreaModule } from "./contexts/operations/index.js";
import { OrganizationsAreaModule } from "./contexts/organizations/index.js";
import { AuditModule } from "./shared/audit/audit.module.js";
import { AuthenticationGuard } from "./shared/authentication/authentication.guard.js";
import { AuthenticationModule } from "./shared/authentication/authentication.module.js";
import { AuthorizationModule } from "./shared/authorization/authorization.module.js";
import { AuthorizationGuard } from "./shared/authorization/authorization.guard.js";
import { OrganizationGuard } from "./shared/authorization/organization.guard.js";
import { DatabaseModule } from "./shared/database/database.module.js";
import { EncryptionModule } from "./shared/encryption/encryption.module.js";
import { ProblemDetailsFilter } from "./shared/errors/problem-details.filter.js";
import { validationPipe } from "./shared/errors/validation.js";
import { EventsModule } from "./shared/events/events.module.js";
import { FileScanModule } from "./shared/file-scan/file-scan.module.js";
import { FileStorageModule } from "./shared/file-storage/file-storage.module.js";
import { HealthModule } from "./shared/health/health.module.js";
import { JobsModule } from "./shared/jobs/jobs.module.js";
import { LiveModule } from "./shared/live/live.module.js";
import { loggingModule } from "./shared/logging/logging.module.js";
import { MemoryModule } from "./shared/memory/memory.module.js";
import { OperatorSettingsModule } from "./shared/operator-settings/operator-settings.module.js";
import { RateLimitsModule } from "./shared/rate-limits/rate-limits.module.js";
import { RunningModule } from "./shared/running/running.module.js";

/** What every area can use. */
const SHARED = [
  environmentModule,
  loggingModule,
  RunningModule.forRoot(runningSettings),
  MemoryModule,
  RateLimitsModule,
  DatabaseModule,
  AuditModule,
  JobsModule.forRoot(memoryStoreUrl),
  EventsModule,
  EncryptionModule,
  FileStorageModule,
  FileScanModule,
  OperatorSettingsModule,
  AuthenticationModule,
  AuthorizationModule,
  LiveModule,
  HealthModule,
];

/** The whole backend: one module for each area. */
@Module({
  imports: [
    ...SHARED,
    OrganizationsAreaModule,
    AuthenticationAreaModule,
    ChatAreaModule,
    CallsAreaModule,
    OperationsAreaModule,
  ],
  providers: [
    { provide: APP_FILTER, useClass: ProblemDetailsFilter },
    { provide: APP_PIPE, useValue: validationPipe },
    // In this order: too many requests, who is it, may they, may their organization.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AuthenticationGuard },
    { provide: APP_GUARD, useClass: AuthorizationGuard },
    { provide: APP_GUARD, useClass: OrganizationGuard },
  ],
})
export class AppModule {}
