import { type DynamicModule, Logger, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { DomainError } from "@/shared/errors/domain-error.js";
import { BullmqBroker } from "@/shared/messaging/bullmq/bullmq-broker.js";
import { Inbox } from "@/shared/messaging/inbox.js";
import { MessagingModule } from "@/shared/messaging/messaging.module.js";
import { RunningJobs } from "@/shared/running/jobs/running-jobs.js";
import { BullmqFailedJobs } from "./bullmq-failed-jobs.js";
import { BullmqSchedules } from "./bullmq-schedules.js";
import { EachOrganization } from "./each-organization.js";
import { FailedJobs } from "./failed-jobs.js";
import { Jobs } from "./jobs.js";
import { MessageCleaner } from "./message-cleaner.js";
import { Schedules } from "./schedules.js";

const logger = new Logger("Jobs");

type Settings = { RUNS_RECEIVERS: string };

/** Whether this process does the jobs too (`RUNS_RECEIVERS`). A provider, so that tests can say no. */
export const RECEIVES_JOBS = Symbol("RECEIVES_JOBS");
const receivesJobs = {
  provide: RECEIVES_JOBS,
  inject: [ConfigService],
  useFactory: (config: ConfigService<Settings, true>): boolean =>
    config.get("RUNS_RECEIVERS", { infer: true }) === "true",
};

/** Jobs over BullMQ, the failed ones, and work at fixed times. */
@Module({})
export class JobsModule {
  /** @param url - Redis that writes to disk. The cache would throw jobs away (ASYNC-REDIS-01). */
  static forRoot(url: string): DynamicModule {
    const broker = new BullmqBroker({
      url,
      app: "api",
      onError: (error) => {
        logger.error({ err: error }, "a job failed, or Redis has a problem");
      },
      errorCodeOf: (error) =>
        error instanceof DomainError ? error.code : undefined,
    });
    return {
      module: JobsModule,
      global: true,
      imports: [
        MessagingModule.forRoot({
          app: "api",
          database: UnitOfWork,
          jobs: broker,
          watch: RunningJobs,
        }),
      ],
      providers: [
        {
          provide: Schedules,
          inject: [RunningJobs],
          useFactory: (running: RunningJobs) =>
            new BullmqSchedules(url, running),
        },
        receivesJobs,
        {
          provide: Jobs,
          inject: [Inbox, Schedules, RECEIVES_JOBS, RunningJobs],
          useFactory: (
            inbox: Inbox,
            schedules: Schedules,
            receives: boolean,
            watch: RunningJobs,
          ) => new Jobs({ inbox, broker, watch, schedules, receives }),
        },
        { provide: BullmqBroker, useValue: broker },
        MessageCleaner,
        {
          provide: FailedJobs,
          useFactory: () => new BullmqFailedJobs(url, "api"),
        },
        EachOrganization,
      ],
      exports: [Jobs, FailedJobs, EachOrganization],
    };
  }
}
